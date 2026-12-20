import { Component } from 'react'
import { reportUnexpectedError } from '../monitoring.js'
import ErrorFallback from './ErrorFallback.jsx'

export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    reportUnexpectedError(error, { area: 'react' })
  }

  render() {
    return this.state.failed ? <ErrorFallback /> : this.props.children
  }
}
