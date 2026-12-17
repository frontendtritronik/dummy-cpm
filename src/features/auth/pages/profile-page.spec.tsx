import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ProfilePage } from './profile-page'

vi.mock('../api/auth.api', () => ({
  getProfile: vi.fn(),
}))

import { getProfile } from '../api/auth.api'

describe('ProfilePage Component', () => {
  let queryClient: QueryClient

  beforeEach(() => {
    vi.clearAllMocks()
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    })
  })

  const renderComponent = () => {
    return render(
      <QueryClientProvider client={queryClient}>
        <ProfilePage />
      </QueryClientProvider>,
    )
  }

  it('renders loading indicator when fetching profile', () => {
    vi.mocked(getProfile).mockReturnValue(new Promise(() => {}))

    renderComponent()

    expect(screen.getByText(/loading profile/i)).toBeInTheDocument()
  })

  it('renders user profile without two-factor settings', async () => {
    vi.mocked(getProfile).mockResolvedValueOnce({
      id: 'usr_456',
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'admin',
    })

    renderComponent()

    expect(await screen.findByText('Alice Johnson')).toBeInTheDocument()
    expect(screen.getByText('alice@example.com')).toBeInTheDocument()
    expect(screen.queryByText(/security settings/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
  })
})
