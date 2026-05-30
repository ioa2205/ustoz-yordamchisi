import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service.js'

@Injectable()
export class StudentsRepository {
  constructor(public readonly prisma: PrismaService) {}
}
