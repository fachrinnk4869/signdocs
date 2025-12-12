import { useState } from 'react'
import './App.css'
import PdfDragger from './components/PdfWithDraggableImage.jsx'

function App() {
  const [count, setCount] = useState(0)

  return (
    <>
      <PdfDragger />
    </>
  )
}

export default App
