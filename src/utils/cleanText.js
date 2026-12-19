import filter from 'leo-profanity'
import { flatWords } from 'russian-bad-words'

filter.loadDictionary('en')
filter.add(flatWords)

export default function cleanText(text) {
  // Separate words from punctuation without changing the original formatting.
  return filter.clean(text).replace(/[\p{L}\p{N}]+/gu, (word) => filter.clean(word))
}
