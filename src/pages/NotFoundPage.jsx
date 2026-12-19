import { useTranslation } from 'react-i18next'
import { Anchor, Container, Stack, Text, Title } from '@mantine/core'
import { Link } from 'react-router'

export default function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <Container component="main" size="sm" py="xl">
      <Stack gap="sm" align="center">
        <Title order={1}>{t('notFound.title')}</Title>
        <Text c="dimmed">{t('notFound.description')}</Text>
        <Anchor component={Link} to="/">{t('common.home')}</Anchor>
      </Stack>
    </Container>
  )
}
