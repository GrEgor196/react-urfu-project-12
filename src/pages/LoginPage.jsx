import { Anchor, Button, Container, Paper, PasswordInput, Stack, TextInput, Title } from '@mantine/core'
import { useForm } from '@mantine/form'
import { Link } from 'react-router'

export default function LoginPage() {
  const form = useForm({
    mode: 'uncontrolled',
    initialValues: {
      username: '',
      password: '',
    },
  })

  return (
    <Container component="main" size="xs" py="xl">
      <Paper withBorder p="xl" radius="md">
        <Stack>
          <Title order={1}>Войти</Title>
          <form onSubmit={(event) => event.preventDefault()}>
            <Stack>
              <TextInput
                label="Имя пользователя"
                name="username"
                autoComplete="username"
                autoFocus
                required
                key={form.key('username')}
                {...form.getInputProps('username')}
              />
              <PasswordInput
                label="Пароль"
                name="password"
                autoComplete="current-password"
                required
                key={form.key('password')}
                {...form.getInputProps('password')}
              />
              <Button type="submit">Войти</Button>
            </Stack>
          </form>
          <Anchor component={Link} to="/">На главную</Anchor>
        </Stack>
      </Paper>
    </Container>
  )
}
