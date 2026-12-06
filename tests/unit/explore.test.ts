jest.mock('next/cache', () => ({ unstable_cache: jest.fn() }))
jest.mock('@/lib/supabase', () => ({ createSupabasePublicClient: jest.fn() }))

import { exploreHref, getPageItems, parseExploreParams } from '@/lib/explore'


describe('parseExploreParams', () => {
  it('defaults to name A-Z, all developers, page 1', () => {
    expect(parseExploreParams({})).toEqual({ query: '', sort: 'name', filter: 'all', range: '', page: 1 })
  })

  it('keeps known values and drops unknown ones', () => {
    expect(parseExploreParams({ q: ' faisal ', sort: 'prs', filter: 'has_prs', range: 'F-J', page: '3' })).toEqual({
      query: 'faisal',
      sort: 'prs',
      filter: 'has_prs',
      range: 'f-j',
      page: 3,
    })
    expect(parseExploreParams({ sort: 'drop table', filter: 'x', range: 'a-z', page: '-2' })).toEqual({
      query: '',
      sort: 'name',
      filter: 'all',
      range: '',
      page: 1,
    })
  })
})

describe('exploreHref', () => {
  const base = parseExploreParams({ q: 'abc', range: 'a-e', page: '4' })

  it('resets to page 1 when a filter changes and omits defaults', () => {
    expect(exploreHref(base, { range: 'k-o' })).toBe('/explore?q=abc&range=k-o')
    expect(exploreHref(parseExploreParams({}))).toBe('/explore')
  })

  it('keeps the other params when paging', () => {
    expect(exploreHref(base, { page: 5 })).toBe('/explore?q=abc&range=a-e&page=5')
  })
})

describe('getPageItems', () => {
  it('shows first, last and the neighbors of the current page', () => {
    expect(getPageItems(1, 1)).toEqual([1])
    expect(getPageItems(1, 52)).toEqual([1, 2, 'gap', 52])
    expect(getPageItems(10, 52)).toEqual([1, 'gap', 9, 10, 11, 'gap', 52])
    expect(getPageItems(3, 4)).toEqual([1, 2, 3, 4])
  })
})
