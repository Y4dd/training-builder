import { beforeEach, expect, it, vi } from 'vitest'
import { sampleProject } from './sample'
import { BROKEN_KEY, exportFile, KEY, load, save } from './storage'

beforeEach(() => localStorage.clear())

it('saves and loads', () => {
  expect(load()).toEqual({ project: null })
  const p = sampleProject('sample')
  expect(save(p)).toBeNull()
  expect(load()).toEqual({ project: p })
})

it('keeps a copy of data it cannot read', () => {
  localStorage.setItem(KEY, '{broken')
  expect(load().problem).toMatch(/copy was kept/)
  expect(localStorage.getItem(BROKEN_KEY)).toBe('{broken')
})

it('says when it could not save', () => {
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
  expect(save(sampleProject('sample'))).toMatch(/not saved/)
  full.mockRestore()
})

it('names the export after the project', () => {
  expect(exportFile({ ...sampleProject('sample'), name: 'My Café: v2!' }).name).toBe('my-café-v2.json')
  expect(exportFile({ ...sampleProject('sample'), name: '  ' }).name).toBe('training.json')
})
