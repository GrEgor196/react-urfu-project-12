import { Anchor, Button, Container, Stack, Text, Title } from '@mantine/core'
import { useTranslation } from 'react-i18next'

export default function ErrorFallback() {
  const { t } = useTranslation()
  return (
    <Container component="main" size="sm" py="xl">
      <Stack role="alert">
        <Title order={1}>{t('errorScreen.title')}</Title>
        <Text>{t('errorScreen.description')}</Text>
        <Button onClick={() => window.location.reload()}>{t('errorScreen.reload')}</Button>
        <Anchor href="/">{t('common.home')}</Anchor>
      </Stack>
    </Container>
  )
}
