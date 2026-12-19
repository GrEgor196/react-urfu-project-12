import { Button, Container, Stack, Text, Title } from '@mantine/core'
import useAuthStore from '../stores/authStore.js'

export default function ChatPage() {
  const username = useAuthStore((state) => state.username)
  const clearAuth = useAuthStore((state) => state.clearAuth)
  return (
    <Container component="main" size="sm" py="xl">
      <Stack gap="sm">
        <Title order={1}>Hexlet Chat</Title>
        <Text c="dimmed">Приложение готово к разработке.</Text>
        <Text>Вы вошли как {username}</Text>
        <Button variant="default" onClick={clearAuth}>Выйти</Button>
      </Stack>
    </Container>
  )
}
