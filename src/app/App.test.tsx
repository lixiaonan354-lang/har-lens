// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { App } from './App'

test('renders the workspace, navigates tabs and switches Privacy Shield', async () => {
  const user = userEvent.setup()
  render(<App />)
  expect(screen.getByRole('heading', { name: /drop your HAR file/i })).toBeVisible()
  const tabs = within(screen.getByRole('navigation')).getAllByRole('button')
  expect(tabs.map((t) => t.textContent)).toEqual([
    'Overview',
    'Waterfall',
    'Diagnostics',
    'Version Diff',
  ])
  for (const tab of tabs) {
    await user.click(tab)
    expect(tab).toHaveAttribute('aria-current', 'page')
  }
  const privacy = screen.getByRole('switch', { name: 'Privacy Shield' })
  expect(privacy).toBeChecked()
  await user.click(privacy)
  expect(privacy).not.toBeChecked()
  expect(screen.getByRole('button', { name: /load demo/i })).toBeVisible()
})
