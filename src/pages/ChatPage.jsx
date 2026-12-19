import { Anchor, Container, Stack, Text, Title } from '@mantine/core'
import { Link } from 'react-router'

export default function ChatPage() {
  return (
    <Container component="main" size="sm" py="xl">
      <Stack gap="sm">
        <Title order={1}>Hexlet Chat</Title>
        <Text c="dimmed">Приложение готово к разработке.</Text>
        <Anchor component={Link} to="/login">Войти</Anchor>
      </Stack>
    </Container>
  )
}
