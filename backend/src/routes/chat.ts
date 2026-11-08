import { Router } from 'express'
import { handleChat } from '../handlers/chat.js'

const router = Router()

router.post('/', (req, res) => handleChat(req, res))

export default router
