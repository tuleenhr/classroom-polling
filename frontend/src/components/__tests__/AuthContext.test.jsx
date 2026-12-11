import React from 'react'
import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

import { AuthCheck, userAuth } from '../AuthContext'

const Probe = () => {
  const { isHosting, currSesh } = userAuth()
  return (
    <div>
      <div data-testid="isHosting">{String(isHosting)}</div>
      <div data-testid="currSesh">{currSesh}</div>
    </div>
  )
}

describe('AuthContext per-tab session state', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
  })

  it('reads hostingSession and currSesh from sessionStorage', () => {
    window.sessionStorage.setItem('hostingSession', 'true')
    window.sessionStorage.setItem('currSesh', 'ABC123')

    render(
      <AuthCheck>
        <Probe />
      </AuthCheck>
    )

    expect(screen.getByTestId('isHosting').textContent).toBe('true')
    expect(screen.getByTestId('currSesh').textContent).toBe('ABC123')
  })

  it('migrates hostingSession and currSesh from localStorage to sessionStorage once', () => {
    window.localStorage.setItem('hostingSession', 'true')
    window.localStorage.setItem('currSesh', 'XYZ999')

    render(
      <AuthCheck>
        <Probe />
      </AuthCheck>
    )

    expect(window.sessionStorage.getItem('hostingSession')).toBe('true')
    expect(window.sessionStorage.getItem('currSesh')).toBe('XYZ999')
    expect(window.localStorage.getItem('hostingSession')).toBe(null)
    expect(window.localStorage.getItem('currSesh')).toBe(null)
  })
})

