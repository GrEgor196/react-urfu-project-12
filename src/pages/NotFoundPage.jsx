import { Anchor, Container, Stack, Text, Title } from '@mantine/core'
import { Link } from 'react-router'

export default function NotFoundPage() {
  return (
    <Container component="main" size="sm" py="xl">
      <Stack gap="sm" align="center">
        <Title order={1}>404 — Страница не найдена</Title>
        <Text c="dimmed">Проверьте адрес или вернитесь на главную страницу.</Text>
        <Anchor component={Link} to="/">На главную</Anchor>
      </Stack>
    </Container>
  )
}
