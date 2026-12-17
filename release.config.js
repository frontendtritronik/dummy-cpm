export default {
  repositoryUrl:
    'https://gitops.tritronik.com/tritronik-cakra/customer-profile-mediation-web.git',
  branches: ['main', { name: 'rc/*', prerelease: 'rc' }],
  plugins: [
    '@semantic-release/commit-analyzer',
    '@semantic-release/release-notes-generator',
    '@semantic-release/changelog',
    ['@semantic-release/npm', { npmPublish: false }],
    [
      '@semantic-release/exec',
      {
        prepareCmd:
          "cat << 'EOF' > .release-notes.md\n${nextRelease.notes}\nEOF",
        publishCmd: 'node scripts/publish-gitea.js ${nextRelease.version}',
      },
    ],
    [
      '@semantic-release/git',
      {
        assets: ['CHANGELOG.md', 'package.json'],
        message:
          'chore(release): ${nextRelease.version} [skip ci]\n\n${nextRelease.notes}',
      },
    ],
  ],
}
