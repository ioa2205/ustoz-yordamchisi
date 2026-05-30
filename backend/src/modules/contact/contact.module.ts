import { Module } from '@nestjs/common'
import { ContactController } from './contact.controller.js'
import { AdminContactMessagesController } from './admin-contact-messages.controller.js'
import { ContactService } from './contact.service.js'
import { TurnstileService } from './turnstile.service.js'

/**
 * Marketing contact form. The public `POST /contact` endpoint and the admin
 * `GET/PATCH /admin/contact-messages` endpoints live together since they share
 * `ContactService`. PrismaService, EnvService, and EmailProducer are all global
 * providers, so no module imports are needed.
 */
@Module({
  controllers: [ContactController, AdminContactMessagesController],
  providers: [ContactService, TurnstileService],
})
export class ContactModule {}
