import { ArgumentMetadata, PipeTransform } from '@nestjs/common';
import { ZodType } from 'zod';

// Validates any argument whose class has a static zod `schema`; passes everything else through.
export class ZodPipe implements PipeTransform {
  transform(value: unknown, { metatype }: ArgumentMetadata) {
    const schema = (metatype as { schema?: ZodType } | undefined)?.schema;
    return schema ? schema.parse(value) : value;
  }
}
