import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProfileCard } from './profile-card'

describe('ProfileCard Component', () => {
  it('should render user profile information correctly', () => {
    render(<ProfileCard name="Jane Doe" email="jane@example.com" />)

    expect(
      screen.getByRole('heading', { name: /user profile/i }),
    ).toBeInTheDocument()
    expect(screen.getByText('Jane Doe')).toBeInTheDocument()
    expect(screen.getByText('jane@example.com')).toBeInTheDocument()
  })
})
