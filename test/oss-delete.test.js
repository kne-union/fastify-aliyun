const Fastify = require('fastify');
const { expect } = require('chai');
const OSS = require('ali-oss');
const service = require('../libs/services/oss');

const rejection = promise =>
  promise.then(
    () => {
      throw new Error('expected rejection');
    },
    err => err
  );

describe('@kne/fastify-aliyun oss 删除', () => {
  let fastify, oss, calls, fail, failOnce;

  const options = { oss: { region: 'oss-cn-hangzhou', accessKeyId: 'id', accessKeySecret: 'secret', bucket: 'demo-1250000000', baseDir: 'base' } };
  const key = filename => `base/${filename}`;
  const notFound = () => Object.assign(new Error('missing'), { code: 'NoSuchKey' });

  const record = input => {
    calls.push(input);
    const err = fail;
    if (failOnce) {
      fail = null;
    }
    return err;
  };

  const restore = [];
  const stub = (target, name, fn) => {
    const original = target[name];
    expect(original).to.be.a('function');
    target[name] = fn;
    restore.push(() => (target[name] = original));
  };

  beforeEach(async () => {
    calls = [];
    fail = null;
    failOnce = false;
    const handle = input => {
      const err = record(input);
      if (err) throw err;
      return {};
    };
    stub(OSS.prototype, 'delete', async name => handle(name));
    stub(OSS.prototype, 'deleteMulti', async names => handle(names));

    fastify = Fastify();
    fastify.decorate('aliyun', { services: {} });
    await fastify.register(service, options);
    oss = fastify.aliyun.services.oss;
  });

  afterEach(async () => {
    restore.splice(0).forEach(fn => fn());
    await fastify.close();
  });

  describe('deleteFile', () => {
    it('should delete the object', async () => {
      await oss.deleteFile({ filename: 'a.txt' });
      expect(calls).to.deep.equal([key('a.txt')]);
    });

    it('should succeed when the object does not exist', async () => {
      fail = notFound();
      await oss.deleteFile({ filename: 'a.txt' });
      expect(calls).to.have.length(1);
    });

    it('should throw when deletion fails', async () => {
      fail = new Error('denied');
      const err = await rejection(oss.deleteFile({ filename: 'a.txt' }));
      expect(err.message).to.equal('denied');
    });

    it('should reject an empty filename', async () => {
      const err = await rejection(oss.deleteFile({ filename: ' ' }));
      expect(err.message).to.equal('filename 不能为空');
      expect(calls).to.have.length(0);
    });
  });

  describe('deleteFiles', () => {
    it('should not call the service for an empty list', async () => {
      expect(await oss.deleteFiles({ filenames: [] })).to.deep.equal({ deleted: [], failed: [] });
      expect(calls).to.have.length(0);
    });

    it('should deduplicate and split into batches of 1000', async () => {
      const filenames = Array.from({ length: 1001 }, (_, i) => `f${i}`);
      const result = await oss.deleteFiles({ filenames: [...filenames, 'f0'] });
      expect(calls.map(batch => batch.length)).to.deep.equal([1000, 1]);
      expect(calls[1]).to.deep.equal([key('f1000')]);
      expect(result).to.deep.equal({ deleted: filenames, failed: [] });
    });

    it('should report failed batch and continue with the rest', async () => {
      const filenames = Array.from({ length: 1001 }, (_, i) => `f${i}`);
      fail = new Error('timeout');
      failOnce = true;
      const result = await oss.deleteFiles({ filenames });
      expect(result.failed).to.have.length(1000);
      expect(result.failed[0]).to.deep.equal({ filename: 'f0', message: 'timeout' });
      expect(result.deleted).to.deep.equal(['f1000']);
    });
  });
});
