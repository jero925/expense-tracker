import { z } from 'zod';
import { CategoryKind } from '../generated/prisma/enums';
import { recordIdSchema } from '../record-id';

const cleanText = z.string().trim().min(1).refine((text) => !text.includes('\0'));
const mutableCategoryFields = {
  name: cleanText.max(120),
  icon: cleanText.max(64),
  parentId: recordIdSchema.nullable().optional(),
};

export const categoryCreateSchema = z.strictObject({ kind: z.enum(CategoryKind), ...mutableCategoryFields });
export const categoryUpdateSchema = z.strictObject(mutableCategoryFields).partial()
  .refine((input) => Object.keys(input).length > 0);
