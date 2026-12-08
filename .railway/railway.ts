import { defineRailway, github, project, service } from 'railway/iac'

const deployTargets: Record<string, { branch: string; mode: string }> = {
  production: { branch: 'master', mode: 'production' },
  release: { branch: 'release', mode: 'production' },
  develop: { branch: 'develop', mode: 'development' },
}

export default defineRailway(ctx => {
  const environment = ctx.environment ?? ''

  const target = deployTargets[environment]
  if (!target) throw new Error(`No og deploy target for Railway environment "${environment}"`)

  const { branch, mode } = target

  const og = service('og', {
    source: github('shapeshift/og', { branch, checkSuites: true }),
    build: {
      builder: 'RAILPACK',
      buildCommand: `yarn build --mode ${mode}`,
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
        '.env.development',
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
