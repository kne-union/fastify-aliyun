const OSS = require('ali-oss');
const fp = require('fastify-plugin');

module.exports = fp(async (fastify, options) => {
  const { services } = fastify.aliyun;
  const createClient = () => {
    return new OSS({
      region: options.oss.region,
      accessKeyId: options.oss.accessKeyId,
      accessKeySecret: options.oss.accessKeySecret,
      bucket: options.oss.bucket,
      secure: true
    });
  };

  const uploadFile = async ({ file, filename }) => {
    const client = createClient();
    await client.put(`${options.oss.baseDir}/${filename}`, file);
  };

  const uploadFileStream = async ({ stream, filename }) => {
    const client = createClient();
    await client.putStream(`${options.oss.baseDir}/${filename}`, stream);
  };

  const downloadFile = async ({ filename }) => {
    const client = createClient();
    const result = await client.get(`${options.oss.baseDir}/${filename}`);
    return result.content;
  };

  const getFileStream = async ({ filename }) => {
    const client = createClient();
    const result = await client.getStream(`${options.oss.baseDir}/${filename}`);
    return result.stream;
  };

  const getFileLink = ({ filename, expires }) => {
    const client = createClient();
    return client.signatureUrl(`${options.oss.baseDir}/${filename}`, { expires: expires || 3600 });
  };

  const assertFilename = filename => {
    if (typeof filename !== 'string' || !filename.trim()) {
      throw new Error('filename 不能为空');
    }
    return filename;
  };

  const splitBatches = (filenames, size = 1000) => {
    const list = [...new Set(filenames || [])].map(assertFilename);
    const batches = [];
    for (let i = 0; i < list.length; i += size) {
      batches.push(list.slice(i, i + size));
    }
    return batches;
  };

  const failBatch = (batch, err) => batch.map(filename => ({ filename, message: (err && err.message) || String(err) }));

  const deleteFile = async ({ filename }) => {
    assertFilename(filename);
    const client = createClient();
    try {
      await client.delete(`${options.oss.baseDir}/${filename}`);
    } catch (err) {
      if (err.code !== 'NoSuchKey') {
        throw err;
      }
    }
  };

  const deleteFiles = async ({ filenames }) => {
    const result = { deleted: [], failed: [] };
    const batches = splitBatches(filenames);
    if (!batches.length) {
      return result;
    }
    const client = createClient();
    for (const batch of batches) {
      try {
        // OSS 批量删除按整批成功或失败，不存在的对象同样视为成功
        await client.deleteMulti(
          batch.map(filename => `${options.oss.baseDir}/${filename}`),
          { quiet: true }
        );
        result.deleted.push(...batch);
      } catch (err) {
        result.failed.push(...failBatch(batch, err));
      }
    }
    return result;
  };

  services.oss = {
    createClient, uploadFile, uploadFileStream, getFileLink, downloadFile, getFileStream, deleteFile, deleteFiles
  };
});
