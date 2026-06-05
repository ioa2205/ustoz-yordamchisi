import { Injectable } from '@nestjs/common'
import argon2 from 'argon2'
import bcrypt from 'bcryptjs'
import { EnvService } from '../../../config/env.service.js'

/**
 * Argon2id wrapper. Memory/time/parallelism come from env (`ARGON2_*`).
 *
 * An optional `ARGON2_PEPPER` env var is concatenated to the secret-side of
 * each hash. Rotating the pepper requires a dual-verify migration; the path
 * is intentionally simple here — peppered hashes are otherwise indistinguishable
 * from non-peppered ones, so a single `ARGON2_PEPPER` swap will break verification
 * for every existing user. Leave unset unless you've planned the rotation.
 */
@Injectable()
export class PasswordHasher {
  constructor(private readonly env: EnvService) {}

  async hash(plain: string): Promise<string> {
    return argon2.hash(this.peppered(plain), {
      type: argon2.argon2id,
      memoryCost: this.env.get('ARGON2_MEMORY_KIB'),
      timeCost: this.env.get('ARGON2_ITERATIONS'),
      parallelism: this.env.get('ARGON2_PARALLELISM'),
    })
  }

  async verify(hash: string, plain: string): Promise<boolean> {
    try {
      if (this.isLegacyBcryptHash(hash)) {
        // Legacy FastAPI passwords were bcrypt hashes without the new
        // Argon2-only pepper. A successful login upgrades them immediately.
        return await bcrypt.compare(plain, hash)
      }
      return await argon2.verify(hash, this.peppered(plain))
    } catch {
      return false
    }
  }

  isLegacyBcryptHash(hash: string): boolean {
    return hash.startsWith('$2a$') || hash.startsWith('$2b$')
  }

  /** True if the hash was produced by a non-current set of Argon2 parameters. */
  needsRehash(hash: string): boolean {
    return argon2.needsRehash(hash, {
      memoryCost: this.env.get('ARGON2_MEMORY_KIB'),
      timeCost: this.env.get('ARGON2_ITERATIONS'),
      parallelism: this.env.get('ARGON2_PARALLELISM'),
    })
  }

  private peppered(plain: string): string {
    const pepper = this.env.get('ARGON2_PEPPER')
    return pepper ? `${plain}${pepper}` : plain
  }
}
