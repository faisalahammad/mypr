describe('root layout metadata', () => {
  it('exports the expected site-wide SEO metadata', async () => {
    const layoutModule = await import('@/app/layout')

    // Canonical is per page; a root-level one would point every profile at the homepage
    expect(layoutModule.metadata).not.toHaveProperty('alternates')
    expect(layoutModule.metadata).toMatchObject({
      metadataBase: new URL('https://mypr.pro.bd'),
      title: {
        default: 'MyPR',
        template: '%s | MyPR',
      },
      description: 'MyPR helps developers turn merged pull requests into a public portfolio they can share anywhere.',
      openGraph: {
        title: 'MyPR',
        url: 'https://mypr.pro.bd',
        siteName: 'MyPR',
        images: [
          expect.objectContaining({
            url: '/og-mypr.jpg',
          }),
        ],
      },
      twitter: {
        card: 'summary_large_image',
        title: 'MyPR',
        images: ['/og-mypr.jpg'],
      },
      robots: {
        index: true,
        follow: true,
      },
    })

    expect(layoutModule.metadata.keywords).toEqual([
      'MyPR',
      'pull request portfolio',
      'developer portfolio',
      'GitHub pull requests',
      'merged PR timeline',
      'open source contributions',
      'engineering portfolio',
      'shareable PR profile',
    ])
  })
})
