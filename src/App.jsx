import { Container, Stack, Text, Title } from '@mantine/core'

export default function App() {
  return (
    <Container component="main" size="sm" py="xl">
      <Stack gap="sm">
        <Title order={1}>Hexlet Chat</Title>
        <Text c="dimmed">Приложение готово к разработке.</Text>
      </Stack>
    </Container>
  )
}
