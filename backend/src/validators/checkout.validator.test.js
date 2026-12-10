const { participantSchema } = require('./checkout.validator');

const participant = {
  departureId: '507f1f77bcf86cd799439011',
  firstName: 'Ana',
  lastName: 'Trail',
  documentId: '12345678Z',
  email: 'ana@example.com'
};

describe('checkout participant validation', () => {
  test.each(['12345678Z', 'X1234567L', 'AB12345'])(
    'accepts valid document %s',
    (documentId) => {
      expect(participantSchema.safeParse({ ...participant, documentId }).success).toBe(true);
    }
  );

  test.each(['12345678A', 'X1234567A', 'AB12!', 'ABCD'])(
    'rejects invalid document %s',
    (documentId) => {
      expect(participantSchema.safeParse({ ...participant, documentId }).success).toBe(false);
    }
  );

  test('normalizes document case and common separators', () => {
    const result = participantSchema.safeParse({
      ...participant,
      documentId: ' 12345678-z '
    });

    expect(result.success).toBe(true);
    expect(result.data.documentId).toBe('12345678Z');
  });

  test.each([undefined, '', 'not-an-email', 'a@b..com'])(
    'requires a valid email (%s)',
    (email) => {
      const data = { ...participant };
      if (email === undefined) {
        delete data.email;
      } else {
        data.email = email;
      }

      expect(participantSchema.safeParse(data).success).toBe(false);
    }
  );
});
