import { Anchor, Button, Container, Paper, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core'
import { useForm } from '@mantine/form'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import login from '../api/login.js'
import useAuthStore from '../stores/authStore.js'

export default function LoginPage() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((state) => state.setAuth)
  const [error, setError] = useState(null)
  const form = useForm({
    mode: 'uncontrolled',
    initialValues: {
      username: '',
      password: '',
    },
  })

  const handleSubmit = async (values) => {
    if (form.submitting) return
    const sessionVersion = useAuthStore.getState().sessionVersion
    setError(null)
    try {
      const auth = await login(values)
      if (useAuthStore.getState().sessionVersion !== sessionVersion) return
      setAuth(auth)
      navigate('/', { replace: true })
    } catch (error) {
      if (useAuthStore.getState().sessionVersion !== sessionVersion) return
      setError(error.message)
    }
  }

  return (
    <Container component="main" size="xs" py="xl">
      <Paper withBorder p="xl" radius="md">
        <Stack>
          <Title order={1}>Войти</Title>
          <form onSubmit={form.onSubmit(handleSubmit)}>
            <Stack>
              <TextInput
                label="Имя пользователя"
                name="username"
                autoComplete="username"
                autoFocus
                required
                disabled={form.submitting}
                key={form.key('username')}
                {...form.getInputProps('username')}
              />
              <PasswordInput
                label="Пароль"
                name="password"
                autoComplete="current-password"
                required
                disabled={form.submitting}
                key={form.key('password')}
                {...form.getInputProps('password')}
              />
              {error && <Text c="red" role="alert">{error}</Text>}
              <Button type="submit" loading={form.submitting}>Войти</Button>
            </Stack>
          </form>
          <Anchor component={Link} to="/signup">Регистрация</Anchor>
        </Stack>
      </Paper>
    </Container>
  )
}
