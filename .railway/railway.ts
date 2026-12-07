import { defineRailway, github, project, service } from 'railway/iac'

const deployTargets: Record<string, { branch: string; domain: string }> = {
  production: { branch: 'master', domain: 'og.shapeshift.com' },
  release: { branch: 'release', domain: 'release-og.shapeshift.com' },
  develop: { branch: 'develop', domain: 'dev-og.shapeshift.com' },
}

export default defineRailway(ctx => {
  const environment = ctx.environment ?? ''

  const target = deployTargets[environment]
  if (!target) throw new Error(`No og deploy target for Railway environment "${environment}"`)

  const og = service('og', {
    source: github('shapeshift/og', { branch: target.branch, checkSuites: true }),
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
    domains: [target.domain],
  })

  return project('og', { resources: [og] })
})
