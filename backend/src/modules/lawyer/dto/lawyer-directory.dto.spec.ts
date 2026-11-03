import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { QueryLawyerDirectoryDto } from './lawyer-directory.dto';

const TUAN = '95aa2d64-afba-4004-8bb4-d31f0888d353';
const HAN = '913e3152-7c1c-4cfe-abd5-852705a79f67';

// `slugs` arrives as one comma-separated query value (the cards under an
// AI assistant answer, step 9).
async function parse(query: Record<string, string>) {
  const dto = plainToInstance(QueryLawyerDirectoryDto, query);
  return { dto, errors: await validate(dto) };
}

describe('QueryLawyerDirectoryDto.slugs', () => {
  it('splits a comma-separated list', async () => {
    const { dto, errors } = await parse({ slugs: ` ${TUAN} ,${HAN},` });

    expect(errors).toHaveLength(0);
    expect(dto.slugs).toEqual([TUAN, HAN]);
  });

  it('rejects something that is not a slug', async () => {
    const { errors } = await parse({ slugs: `${TUAN},abc` });

    expect(errors.map((error) => error.property)).toEqual(['slugs']);
  });

  it('caps the list at 10 lawyers', async () => {
    const { errors } = await parse({
      slugs: Array.from({ length: 11 }, () => TUAN).join(','),
    });

    expect(errors.map((error) => error.property)).toEqual(['slugs']);
  });
});
