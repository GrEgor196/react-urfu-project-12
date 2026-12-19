import { createTheme, Text } from '@mantine/core'

export default createTheme({
  components: {
    Text: Text.extend({ styles: { root: { overflowWrap: 'anywhere' } } }),
  },
})
