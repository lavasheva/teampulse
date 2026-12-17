const { gunzipSync } = require('node:zlib')
const { PrismaClient } = require('/app/apps/api/node_modules/@prisma/client')

const tables = [
  'Organization','Project','OrgMembership','ProjectManager','Milestone','Team','TeamMembership',
  'Repository','GitIdentity','Event','TeamAnalysis','WeeklySnapshot',
]

function remap(value, users) {
  if (typeof value === 'string') return users.get(value) ?? value
  if (Array.isArray(value)) return value.map(item => remap(item, users))
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [users.get(k) ?? k, remap(v, users)]))
  }
  return value
}

async function main() {
  if (process.env.RENDER_EXTERNAL_URL !== 'https://teampulse-study.onrender.com') throw new Error('Wrong import service')
  const capsule = process.env.TEAMPULSE_DEFENSE_IMPORT
  if (!capsule || capsule.length > 200000 || !/^[A-Za-z0-9+/=]+$/.test(capsule)) throw new Error('Invalid import value')
  const input = JSON.parse(gunzipSync(Buffer.from(capsule, 'base64'), { maxOutputLength: 4_000_000 }).toString('utf8'))
  if (input.version !== 1 || input.Project?.length !== 1 || input.Organization?.length !== 1
      || !Array.isArray(input.User) || !tables.every(t => Array.isArray(input[t]))) throw new Error('Invalid import payload')
  const projectId = input.Project[0].id
  const prisma = new PrismaClient()
  try {
    const report = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT 1::integer FROM pg_advisory_xact_lock(hashtext('teampulse-defense-import-v1'))`
      const existing = await tx.project.findUnique({ where: { id: projectId }, select: { name: true } })
      if (existing) {
        if (existing.name !== input.Project[0].name) throw new Error('Existing project differs')
        return 'already imported'
      }
      const users = new Map()
      for (const { id, githubId, githubLogin, name, avatarUrl, createdAt } of input.User) {
        const account = await tx.user.upsert({ where: { githubId }, update: {},
          create: { id, githubId, githubLogin, name, avatarUrl, createdAt: new Date(createdAt) }, select: { id: true } })
        users.set(id, account.id)
      }
      for (const table of tables) {
        const rows = remap(input[table], users)
        if (!rows.length) continue
        // SQL identifiers come exclusively from the static table list; the dataset is a bound parameter.
        await tx.$executeRawUnsafe(`INSERT INTO "${table}" SELECT * FROM jsonb_populate_recordset(NULL::"${table}", $1::jsonb)`, JSON.stringify(rows))
      }
      return 'imported'
    }, { timeout: 30000 })
    console.log(`Defense snapshot ${report}: ${input.Project.length} project, ${input.Team.length} teams, ${input.Event.length} events, ${input.WeeklySnapshot.length} weekly snapshots`)
  } finally { await prisma.$disconnect() }
}

main().catch(error => {
  // Prisma errors can include SQL or dataset values: deliberately log only the error class/code.
  console.error('Defense snapshot import failed:', error.code ?? error.name)
  process.exitCode = 1
})
