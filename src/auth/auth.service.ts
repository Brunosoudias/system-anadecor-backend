import { ConflictException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateUserDTO } from './dto/create-user.dto';

@Injectable()
export class AuthService {
    constructor(private readonly prismaService: PrismaService){}
    async register(data: CreateUserDTO){
        const user = await this.prismaService.user.findUnique({
            where: {
                email: data.email
            }
        }) 
        if(user) {
            throw new ConflictException('Usuario já cadastrado com esse e-mail');
        } 
        return this.prismaService.user.create({
            data: {
                full_name: data.full_name,
                email: data.email,
                password: data.password
            }
        });
    }

    async login(data: {email: string, password: string}){
        const user = await this.prismaService.user.findUnique({
            where: {
                email: data.email
            }
        }) 
        if(!user || user.password !== data.password) {
            throw new InternalServerErrorException('E-mail ou senha inválidos');
        } 
        return user;
    }
}
