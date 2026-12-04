require('reflect-metadata');

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { DECORATORS } = require('@nestjs/swagger/dist/constants');
const { validateSync } = require('class-validator');
const { ApiProperty } = require('../dist');

function decorate(options) {
  class Dto {}
  ApiProperty({ type: 'string', ...options })(Dto.prototype, 'value');
  const schema = Reflect.getMetadata(DECORATORS.API_MODEL_PROPERTIES, Dto.prototype, 'value');
  const validate = (value) => validateSync(Object.assign(new Dto(), { value }));
  return { schema, validate };
}

test('email validators produce an OpenAPI format and preserve validation messages', () => {
  const { schema, validate } = decorate({ isEmail: { message: 'Invalid email' } });
  assert.equal(schema.format, 'email');
  assert.equal('isEmail' in schema, false);
  assert.equal(validate('invalid')[0].constraints.isEmail, 'Invalid email');
  assert.deepEqual(validate('reader@example.org'), []);
  assert.equal(decorate({ isEmail: true }).schema.format, 'email');
  assert.equal(decorate({ isEmail: false }).schema.format, undefined);
});

test('both matches forms produce a JSON string pattern and still validate requests', () => {
  for (const matches of [/\S/, { pattern: /\S/, message: 'Missing text' }]) {
    const { schema, validate } = decorate({ matches });
    assert.equal(schema.pattern, /\S/.source);
    assert.equal('matches' in schema, false);
    assert.equal(validate('   ').length, 1);
    assert.deepEqual(validate('ok'), []);
  }
});

test('explicit schema options win, and regex flags remain effective during validation', () => {
  const explicit = decorate({ isEmail: true, format: 'custom', matches: /foo/, pattern: 'bar' });
  assert.equal(explicit.schema.format, 'custom');
  assert.equal(explicit.schema.pattern, 'bar');

  const { schema, validate } = decorate({ matches: /^foo$/i });
  assert.equal('matches' in schema, false);
  assert.equal(schema.pattern, undefined);
  assert.deepEqual(validate('FOO'), []);
  assert.equal(validate('bar').length, 1);
});
