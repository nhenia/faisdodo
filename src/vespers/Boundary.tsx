import { Component, type ReactNode } from "react"

// If anything in the finder crashes, show a usable fallback instead of a blank page
// .
export default class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error("Vespers crashed:", error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <section className="v-app">
        <div className="v-crash">
          <strong>Vespers hit a snag.</strong>
          <button type="button" onClick={() => this.setState({ failed: false })}>
            Try again
          </button>
          <a href="https://www.google.com/maps/search/happy+hour+near+me/" target="_blank" rel="noreferrer">
            Search happy hours on Google Maps instead
          </a>
        </div>
      </section>
    )
  }
}
