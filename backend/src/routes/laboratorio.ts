import { Router } from 'express'
import { handleLaboratorio } from '../handlers/laboratorio.js'

const router = Router()

router.post('/', (req, res) => handleLaboratorio(req, res))

export default router
