import { defineRailway, github, project, service } from 'railway/iac'

const deployBranches: Record<string, string> = {
  production: 'master',
  release: 'release',
  develop: 'develop',
}

export default defineRailway(ctx => {
  const environment = ctx.environment ?? ''

  const branch = deployBranches[environment]
  if (!branch) throw new Error(`No og deploy target for Railway environment "${environment}"`)

  const og = service('og', {
    source: github('shapeshift/og', { branch, checkSuites: true }),
    build: {
      builder: 'RAILPACK',
      buildCommand: 'yarn build',
      watchPatterns: [
        'src/**',
        'public/**',
        'index.html',
        'package.json',
        'yarn.lock',
        '.yarn/patches/**',
        '.yarn/releases/**',
        '.yarnrc.yml',
        'vite.config.ts',
        'tsconfig.json',
        'tsconfig.node.json',
        '.env',
        '.env.production',
      ],
    },
    deploy: {
      healthcheckPath: '/',
      restartPolicyType: 'ALWAYS',
    },
  })

  return project('og', {
    variables: { managed: false },
    resources: [og],
  })
})
