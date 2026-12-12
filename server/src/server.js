
import 'dotenv/config'
import app from './app.js'

const PORT = Number(process.env.PORT || 5000)

const server = app.listen(PORT, () => {
  console.log('-----------------------------------')
  console.log('BookSync Backend')
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`)
  console.log(`Server: http://localhost:${PORT}`)
  console.log('-----------------------------------')
})

server.on('error', (error) => {
  console.error('Server startup failed:', error.message)
  process.exit(1)
})
