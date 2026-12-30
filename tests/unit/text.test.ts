import { describe, expect, test } from 'vitest'
import { compose, countTags, readTags, size } from '../../src/text.ts'

describe('counting', () => {
  test('letters, accents and line breaks', () => {
    expect(size('hello')).toBe(5)
    expect(size('a\nb')).toBe(3)
    expect(size('')).toBe(0)
  })
  test('emoji count the way TikTok counts them, in UTF-16 units', () => {
    expect(size('😀')).toBe(2)
    expect(size('👍🏽')).toBe(4)
    expect(size('👨‍👩‍👧')).toBe(8)
    expect(size('❤️')).toBe(2)
  })
  test('a Windows line break counts once', () => expect(size(compose('instagram', { title: '', caption: 'a\r\nb', tags: '' }).text)).toBe(3))
  test('spaces at the ends do not count, blank lines inside do', () => {
    expect(compose('instagram', { title: '', caption: '  a\n\n\nb \n', tags: '' }).text).toBe('a\n\n\nb')
  })
})

describe('hashtags', () => {
  test('are read however they were typed', () => {
    expect(readTags('#one two,three\n#four  ##five #six#seven')).toEqual(['#one', '#two', '#three', '#four', '#five', '#six', '#seven'])
    expect(readTags(' # , ')).toEqual([])
  })
  test('repeats are dropped, whatever the case', () => expect(readTags('Tea tea #TEA coffee')).toEqual(['#Tea', '#coffee']))
  test('are counted in a text', () => {
    expect(countTags('#one and #two')).toBe(2)
    expect(countTags('#one#two')).toBe(2)
    expect(countTags('Number # 5, C# and a # alone')).toBe(0)
    expect(countTags('#東京 #café #🍵')).toBe(3)
    expect(countTags('see https://example.com/#part and www.example.com/#part')).toBe(0)
    expect(countTags('one\n#two\n#three')).toBe(2)
  })
})

describe('the exact text', () => {
  const w = { title: ' My  title ', caption: 'Hello.', tags: 'a b' }
  test('hashtags go under the caption after a blank line', () => expect(compose('tiktok', w)).toEqual({ title: '', text: 'Hello.\n\n#a #b' }))
  test('only YouTube has a title', () => {
    expect(compose('youtube', w).title).toBe('My title')
    expect(compose('instagram', w).title).toBe('')
  })
  test('hashtags alone, or nothing at all', () => {
    expect(compose('instagram', { ...w, caption: '' }).text).toBe('#a #b')
    expect(compose('instagram', { title: '', caption: ' ', tags: '' }).text).toBe('')
  })
})
