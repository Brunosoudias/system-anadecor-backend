import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateUserDTO } from './dto/create-user.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(private readonly prismaService: PrismaService) {}

  private withoutPassword<T extends { password: string }>(user: T) {
    const { password: _password, ...safeUser } = user;
    return safeUser;
  }

  async register(data: CreateUserDTO) {
    const user = await this.prismaService.user.findUnique({
      where: { email: data.email },
    });
    if (user) {
      throw new ConflictException('Usuario já cadastrado com esse e-mail');
    }
    const created = await this.prismaService.user.create({
      data: {
        full_name: data.full_name,
        email: data.email,
        password: data.password,
      },
    });
    return this.withoutPassword(created);
  }

  async login(data: LoginDto) {
    const user = await this.prismaService.user.findUnique({
      where: { email: data.email },
    });
    if (!user || user.password !== data.password) {
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }
    return this.withoutPassword(user);
  }

  async listUsers() {
    const users = await this.prismaService.user.findMany({
      orderBy: { created_at: 'desc' },
    });
    return users.map((user) => this.withoutPassword(user));
  }
}
