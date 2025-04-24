import { Box } from '@mui/material'
import makeBlockie from 'ethereum-blockies-base64'
import { useEffect, useRef } from 'react'

const ScrollingIdenticons = () => {
  const containerRef = useRef<HTMLDivElement>(null)
  const animationRef = useRef<number | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const scroll = () => {
      if (container.scrollLeft > container.scrollWidth - container.clientWidth) {
        container.scrollLeft = 0
      } else {
        container.scrollLeft += 1
      }
      animationRef.current = requestAnimationFrame(scroll)
    }

    animationRef.current = requestAnimationFrame(scroll)

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [])

  // Generate random addresses for identicons
  const randomAddresses = Array.from(
    { length: 50 },
    () => '0x' + Math.random().toString(16).substring(2, 42).padEnd(40, '0'),
  )

  return (
    <Box
      ref={containerRef}
      sx={{
        position: 'fixed',
        top: '50%',
        left: 0,
        right: 0,
        transform: 'translateY(-50%)',
        display: 'flex',
        overflow: 'hidden',
        zIndex: -1,
      }}
    >
      {randomAddresses.map((address, index) => (
        <Box
          key={index}
          component="img"
          src={makeBlockie(address)}
          alt={`Identicon ${index}`}
          sx={{
            width: '70px',
            height: '70px',
            margin: '0 var(--space-1)',
            borderRadius: '50%',
            opacity: 0.5,
          }}
        />
      ))}
    </Box>
  )
}

export default ScrollingIdenticons
