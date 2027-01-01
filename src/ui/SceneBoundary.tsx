import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  /** Called for any render error inside the 3D scene (WebGL start-up failures included). */
  onError: (error: Error) => void
}

interface State { failed: boolean }

/**
 * Error boundary around the React-Three-Fiber canvas. Any exception thrown while the
 * 3D scene mounts or renders (for example `THREE.WebGLRenderer: Error creating WebGL
 * context`) is caught here and handed to the app, which swaps in the static village
 * fallback with the rest of the site still fully usable.
 */
export class SceneBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('[scene] 3D scene failed to start — switching to the static village view.', error, info.componentStack)
    this.props.onError(error instanceof Error ? error : new Error(String(error)))
  }

  render() {
    if (this.state.failed) return null
    return this.props.children
  }
}
