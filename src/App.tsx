import Vespers from "./vespers/Vespers"
import Boundary from "./vespers/Boundary"

export default function App() {
  return (
    <main>
      <Boundary>
        <Vespers />
      </Boundary>
    </main>
  )
}
