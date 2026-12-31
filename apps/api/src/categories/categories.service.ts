import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { z } from 'zod';
import { DatabaseService } from '../database';
import { Prisma, type Category } from '../generated/prisma/client';
import type { categoryCreateSchema, categoryUpdateSchema } from './category-input';

function serialize({ id, kind, name, icon, parentId, deletedAt }: Category) {
  return {
    id: id.toString(), kind, name, icon, parentId: parentId?.toString() ?? null,
    deletedAt: deletedAt?.toISOString() ?? null,
  };
}

@Injectable()
export class CategoriesService {
  constructor(private readonly database: DatabaseService) {}

  async list() {
    const categories = await this.database.requireClient().category.findMany({
      where: { deletedAt: null }, orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    return categories.map(serialize);
  }

  async get(id: bigint) {
    const category = await this.database.requireClient().category.findUnique({ where: { id } });
    if (!category) throw new NotFoundException();
    return serialize(category);
  }

  async create(input: z.infer<typeof categoryCreateSchema>) {
    return serialize(await this.write(async (client) => {
      if (input.parentId != null) {
        const parent = await client.category.findUnique({ where: { id: input.parentId, deletedAt: null }, select: { kind: true } });
        if (!parent || parent.kind !== input.kind) throw new BadRequestException('Invalid parent category');
      }
      return client.category.create({ data: input });
    }));
  }

  async update(id: bigint, input: z.infer<typeof categoryUpdateSchema>) {
    return serialize(await this.write(async (client) => {
      const current = await client.category.findUnique({ where: { id, deletedAt: null }, select: { kind: true } });
      if (!current) throw new NotFoundException();
      let parentId = input.parentId;
      while (parentId != null) {
        if (parentId === id) throw new BadRequestException('Category hierarchy cannot contain a cycle');
        const parent = await client.category.findUnique({
          where: { id: parentId, deletedAt: null }, select: { parentId: true, kind: true },
        });
        if (!parent || parent.kind !== current.kind) throw new BadRequestException('Invalid parent category');
        parentId = parent.parentId;
      }
      return client.category.update({ where: { id }, data: input });
    }));
  }

  async archive(id: bigint) {
    await this.write(async (client) => {
      const category = await client.category.findUnique({ where: { id }, select: { deletedAt: true } });
      if (!category) throw new NotFoundException();
      if (category.deletedAt) return;
      const activeChild = await client.category.findFirst({ where: { parentId: id, deletedAt: null }, select: { id: true } });
      if (activeChild) throw new ConflictException('Archive or move active subcategories first');
      await client.category.update({ where: { id }, data: { deletedAt: new Date() } });
    });
  }

  private async write<Result>(operation: (client: Prisma.TransactionClient) => Promise<Result>) {
    try {
      // Protect the hierarchy from concurrent reparenting and archival.
      return await this.database.requireClient().$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Category changed concurrently. Retry the request.');
      }
      throw error;
    }
  }
}
