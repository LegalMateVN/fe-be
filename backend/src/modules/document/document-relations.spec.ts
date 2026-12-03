import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Repository } from 'typeorm';
import { AiService } from '../ai/ai.service';
import { DocumentRelationService } from './document-relation.service';
import {
  applyLinks,
  documentLabel,
  IncomingLink,
  LinkedValues,
} from './document-relations';
import { CreateDocumentDto } from './dtos/create-document.dto';
import { UpdateDocumentDto } from './dtos/update-document.dto';
import { DocumentRelation } from './entities/document-relation.entity';
import { Document } from './entities/document.entity';
import { DocumentRelationType } from './enums/documentRelationType.enum';
import { DocumentValidityStatus } from './enums/documentValidityStatus.enum';

const NEW_LAW = {
  title: 'Luật Đất đai 2024',
  documentNumber: '31/2024/QH15',
  effectiveDate: '2024-08-01',
};
const AMENDING_LAW = {
  title: 'Luật sửa đổi Luật Đất đai',
  documentNumber: '43/2024/QH15',
  effectiveDate: '2024-08-01',
};

const replaces = (from: IncomingLink['from'] = NEW_LAW): IncomingLink => ({
  type: DocumentRelationType.REPLACES,
  from,
});
const amends = (from: IncomingLink['from'] = AMENDING_LAW): IncomingLink => ({
  type: DocumentRelationType.AMENDS,
  from,
});

const inForce: LinkedValues = {
  validityStatus: DocumentValidityStatus.IN_FORCE,
  expiredDate: null,
  replacedBy: null,
};

describe('documentLabel', () => {
  it('adds the số hiệu unless the title has it', () => {
    expect(documentLabel(NEW_LAW)).toBe('Luật Đất đai 2024 (31/2024/QH15)');
    expect(
      documentLabel({
        title: 'Luật 31/2024/QH15',
        documentNumber: '31/2024/QH15',
      }),
    ).toBe('Luật 31/2024/QH15');
    expect(documentLabel({ title: 'BLHS', documentNumber: null })).toBe('BLHS');
  });
});

describe('applyLinks', () => {
  it('"Thay thế" expires the older document with the new one\'s date', () => {
    const { values, linkedValidity } = applyLinks(inForce, null, [replaces()]);
    expect(values).toEqual({
      validityStatus: DocumentValidityStatus.EXPIRED,
      expiredDate: '2024-08-01',
      replacedBy: 'Luật Đất đai 2024 (31/2024/QH15)',
    });
    expect(linkedValidity).toEqual({
      validityStatus: { before: 'in_force', applied: 'expired' },
      expiredDate: { before: null, applied: '2024-08-01' },
      replacedBy: { before: null, applied: 'Luật Đất đai 2024 (31/2024/QH15)' },
    });
  });

  it('keeps an expiry date the older document already has', () => {
    const { values, linkedValidity } = applyLinks(
      { ...inForce, expiredDate: '2024-07-31' },
      null,
      [replaces()],
    );
    expect(values.expiredDate).toBe('2024-07-31');
    expect(linkedValidity?.expiredDate).toBeUndefined();
  });

  it('"Sửa đổi, bổ sung" makes it partially expired and lists every amending document', () => {
    const second = {
      title: 'Luật sửa đổi 2025',
      documentNumber: null,
      effectiveDate: null,
    };
    const { values } = applyLinks(inForce, null, [amends(), amends(second)]);
    expect(values).toEqual({
      validityStatus: DocumentValidityStatus.PARTIALLY_EXPIRED,
      expiredDate: null,
      replacedBy: 'Luật sửa đổi Luật Đất đai (43/2024/QH15); Luật sửa đổi 2025',
    });
  });

  it('an amended document that is already expired stays expired', () => {
    const { values, linkedValidity } = applyLinks(
      { ...inForce, validityStatus: DocumentValidityStatus.EXPIRED },
      null,
      [amends()],
    );
    expect(values.validityStatus).toBe(DocumentValidityStatus.EXPIRED);
    expect(linkedValidity?.validityStatus).toBeUndefined();
  });

  it('"Thay thế" wins over "Sửa đổi" and is listed first', () => {
    const { values } = applyLinks(inForce, null, [amends(), replaces()]);
    expect(values.validityStatus).toBe(DocumentValidityStatus.EXPIRED);
    expect(values.replacedBy).toBe(
      'Luật Đất đai 2024 (31/2024/QH15); Luật sửa đổi Luật Đất đai (43/2024/QH15)',
    );
  });

  it('removing the link puts back the values from before it', () => {
    const linked = applyLinks(
      { ...inForce, replacedBy: 'Văn bản ngoài kho' },
      null,
      [replaces()],
    );
    const { values, linkedValidity } = applyLinks(
      linked.values,
      linked.linkedValidity,
      [],
    );
    expect(values).toEqual({ ...inForce, replacedBy: 'Văn bản ngoài kho' });
    expect(linkedValidity).toBeNull();
  });

  it('keeps a value the admin typed by hand after linking', () => {
    const linked = applyLinks(inForce, null, [replaces()]);
    const edited = { ...linked.values, replacedBy: 'Gõ tay' };
    const { values, linkedValidity } = applyLinks(
      edited,
      linked.linkedValidity,
      [],
    );
    expect(values).toEqual({ ...inForce, replacedBy: 'Gõ tay' });
    expect(linkedValidity).toBeNull();
  });

  it('a hand-typed field is no longer rewritten by later links', () => {
    const linked = applyLinks(inForce, null, [replaces()]);
    const edited = { ...linked.values, replacedBy: 'Gõ tay' };
    const { values } = applyLinks(edited, linked.linkedValidity, [
      replaces(),
      amends(),
    ]);
    expect(values.replacedBy).toBe('Gõ tay');
  });

  it('changing the link type updates what it set', () => {
    const linked = applyLinks(inForce, null, [replaces()]);
    const { values, linkedValidity } = applyLinks(
      linked.values,
      linked.linkedValidity,
      [amends(NEW_LAW)],
    );
    expect(values).toEqual({
      validityStatus: DocumentValidityStatus.PARTIALLY_EXPIRED,
      expiredDate: null,
      replacedBy: 'Luật Đất đai 2024 (31/2024/QH15)',
    });
    expect(linkedValidity?.expiredDate).toBeUndefined();
  });

  it('leaves a document without links alone (free-text replacedBy)', () => {
    const own = {
      validityStatus: DocumentValidityStatus.EXPIRED,
      expiredDate: '2020-01-01',
      replacedBy: 'Văn bản ngoài kho',
    };
    expect(applyLinks(own, null, [])).toEqual({
      values: own,
      linkedValidity: null,
    });
  });
});

describe('relations in the DTOs', () => {
  it('parses the JSON string sent by the multipart upload', async () => {
    const dto = plainToInstance(CreateDocumentDto, {
      title: 'Luật mới',
      relations: '[{"documentId":3,"type":"amends"}]',
    });
    expect(await validate(dto)).toEqual([]);
    expect(dto.relations).toEqual([
      { documentId: 3, type: DocumentRelationType.AMENDS },
    ]);
  });

  it('accepts an empty list on edit (removes every link)', async () => {
    const dto = plainToInstance(UpdateDocumentDto, { relations: [] });
    expect(await validate(dto)).toEqual([]);
  });

  it('rejects broken JSON, an unknown type and a bad id', async () => {
    for (const relations of [
      '[{',
      [{ documentId: 3, type: 'repeals' }],
      [{ documentId: 'x', type: 'amends' }],
    ]) {
      const dto = plainToInstance(UpdateDocumentDto, { relations });
      const errors = await validate(dto);
      expect(errors.map((error) => error.property)).toEqual(['relations']);
    }
  });
});

describe('DocumentRelationService', () => {
  function setup(options: { found?: number; reverse?: number } = {}) {
    const relationRepository = {
      count: jest.fn().mockResolvedValue(options.reverse ?? 0),
      find: jest.fn().mockResolvedValue([]),
      insert: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    const documentRepository = {
      count: jest.fn().mockResolvedValue(options.found ?? 1),
      findOne: jest.fn(),
      update: jest.fn(),
    };
    const service = new DocumentRelationService(
      relationRepository as unknown as Repository<DocumentRelation>,
      documentRepository as unknown as Repository<Document>,
      {} as AiService,
    );
    return { service, relationRepository, documentRepository };
  }

  const amendsDoc = (documentId: number) => ({
    documentId,
    type: DocumentRelationType.AMENDS,
  });

  it('rejects a link to itself, a duplicate, a missing document and a cycle', async () => {
    await expect(
      setup().service.validate(5, [amendsDoc(5)]),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      setup().service.validate(5, [amendsDoc(3), amendsDoc(3)]),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      setup({ found: 0 }).service.validate(5, [amendsDoc(3)]),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      setup({ reverse: 1 }).service.validate(5, [amendsDoc(3)]),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      setup().service.validate(null, [amendsDoc(3)]),
    ).resolves.toBeUndefined();
  });

  it('replaces the list and reports removed and current targets', async () => {
    const { service, relationRepository } = setup({ found: 2 });
    relationRepository.find.mockResolvedValue([
      { id: 1, fromDocumentId: 5, toDocumentId: 2, type: 'replaces' },
      { id: 2, fromDocumentId: 5, toDocumentId: 3, type: 'replaces' },
    ]);

    const changed = await service.setRelations(5, [amendsDoc(3), amendsDoc(4)]);

    expect(relationRepository.delete).toHaveBeenCalledWith([1]);
    expect(relationRepository.update).toHaveBeenCalledWith(2, {
      type: DocumentRelationType.AMENDS,
    });
    expect(relationRepository.insert).toHaveBeenCalledWith({
      fromDocumentId: 5,
      toDocumentId: 4,
      type: DocumentRelationType.AMENDS,
    });
    expect(changed.sort()).toEqual([2, 3, 4]);
  });

  it('writes only the linked columns of the older document', async () => {
    const { service, relationRepository, documentRepository } = setup();
    documentRepository.findOne.mockResolvedValue({
      id: 2,
      ...inForce,
      linkedValidity: null,
    });
    relationRepository.find.mockResolvedValue([
      { type: DocumentRelationType.REPLACES, fromDocument: NEW_LAW },
    ]);

    await service.recomputeTargets([2, 2]);

    expect(documentRepository.update).toHaveBeenCalledTimes(1);
    expect(documentRepository.update).toHaveBeenCalledWith(2, {
      validityStatus: DocumentValidityStatus.EXPIRED,
      expiredDate: '2024-08-01',
      replacedBy: 'Luật Đất đai 2024 (31/2024/QH15)',
      linkedValidity: expect.objectContaining({
        validityStatus: { before: 'in_force', applied: 'expired' },
      }) as unknown,
    });
  });

  it('sends amending links as labels and as document ids', async () => {
    const { service, relationRepository } = setup();
    // Two files of one law: same title and number, told apart by id.
    const part1 = { id: 2, title: 'BLHS', documentNumber: '100/2015/QH13' };
    const part2 = { id: 3, title: 'BLHS', documentNumber: '100/2015/QH13' };
    const law = { id: 20, title: 'Luật sửa đổi', documentNumber: null };
    const link = (toDocument: typeof part1) => ({
      type: DocumentRelationType.AMENDS,
      fromDocumentId: 20,
      fromDocument: law,
      toDocumentId: toDocument.id,
      toDocument,
    });

    relationRepository.find.mockResolvedValue([link(part1), link(part2)]);
    expect(await service.relationPayload(20)).toEqual({
      replaces: [],
      amends: ['BLHS (100/2015/QH13)', 'BLHS (100/2015/QH13)'],
      amendedBy: [],
      amendsIds: [2, 3],
      amendedByIds: [],
    });

    relationRepository.find.mockResolvedValue([link(part2)]);
    expect(await service.relationPayload(3)).toMatchObject({
      amends: [],
      amendsIds: [],
      amendedBy: ['Luật sửa đổi'],
      amendedByIds: [20],
    });
  });

  it('does not send a replacing link as an amendment', async () => {
    const { service, relationRepository } = setup();
    relationRepository.find.mockResolvedValue([
      {
        type: DocumentRelationType.REPLACES,
        fromDocumentId: 5,
        fromDocument: { id: 5, ...NEW_LAW },
        toDocumentId: 2,
        toDocument: { id: 2, title: 'Luật cũ', documentNumber: null },
      },
    ]);

    expect(await service.relationPayload(5)).toMatchObject({
      replaces: ['Luật cũ'],
      amendsIds: [],
      amendedByIds: [],
    });
  });
});
