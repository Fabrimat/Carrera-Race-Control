import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { LanguageSwitcher } from './Header'
import { useStore } from '../lib/store'
import { fakeSettingsServer, settingsResponse } from '../test/fixtures'

describe('LanguageSwitcher', () => {
  beforeEach(() => {
    const base = settingsResponse()
    // The factory defaults: English interface, Italian commentary.
    useStore.setState({
      settings: { ...base, ui_language: 'en', commentary: { ...base.commentary, language: 'it' } },
      language: 'en',
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('switches the commentary language together with the interface', async () => {
    const srv = fakeSettingsServer(useStore.getState().settings!)
    vi.stubGlobal('fetch', srv.fetchMock)
    render(<LanguageSwitcher />)
    const select = screen.getByRole('combobox')

    await act(async () => {
      fireEvent.change(select, { target: { value: 'it' } })
    })
    expect(srv.puts.at(-1)).toMatchObject({ ui_language: 'it', commentary: { language: 'it' } })

    await act(async () => {
      fireEvent.change(select, { target: { value: 'en' } })
    })
    expect(srv.puts.at(-1)).toMatchObject({ ui_language: 'en', commentary: { language: 'en' } })
    expect(useStore.getState().settings!.commentary.language).toBe('en')
  })
})
