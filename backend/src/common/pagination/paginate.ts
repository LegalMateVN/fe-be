import { ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import { PageMetaDto } from './page-meta.dto';
import { PageOptionsDto } from './page-options.dto';

export interface Paginated<T> {
  items: T[];
  meta: PageMetaDto;
}

// Shared engine behind every paginated admin list: apply skip/take from a
// PageOptionsDto to a query builder that already has its WHERE/ORDER BY set,
// and shape the result + meta the same way for every module.
export async function paginate<T extends ObjectLiteral>(
  queryBuilder: SelectQueryBuilder<T>,
  pageOptions: PageOptionsDto,
): Promise<Paginated<T>> {
  const [items, total] = await queryBuilder
    .skip(pageOptions.skip)
    .take(pageOptions.limit)
    .getManyAndCount();

  return {
    items,
    meta: new PageMetaDto({
      page: pageOptions.page,
      limit: pageOptions.limit,
      total,
    }),
  };
}
