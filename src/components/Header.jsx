import { useTranslation } from 'react-i18next'
import { Anchor, Button, Container, Group, Paper, Text } from '@mantine/core'
import { Link, useNavigate } from 'react-router'
import useAuthStore from '../stores/authStore.js'
import useLogout from '../hooks/useLogout.js'

export default function Header() {
  const { t } = useTranslation()
  const token = useAuthStore((state) => state.token)
  const username = useAuthStore((state) => state.username)
  const logout = useLogout()
  const navigate = useNavigate()

  return (
    <Paper component="header" withBorder radius={0}>
      <Container size="xl" py="sm">
        <Group justify="space-between">
          <Anchor component={Link} to="/" fw={700} fz="xl">{t('app.name')}</Anchor>
          {token && (
            <Group>
              <Text>{username}</Text>
              <Button variant="default" onClick={() => {
                logout()
                navigate('/login', { replace: true })
              }}>
                {t('common.logout')}
              </Button>
            </Group>
          )}
        </Group>
      </Container>
    </Paper>
  )
}
