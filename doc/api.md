### HTTP接口

#### NLS服务接口

| 接口路径 | 方法 | 说明 | 权限要求 |
|---------|-----|------|---------|
| /nls/getToken | GET | 获取NLS访问令牌 | 无 |
| /nls/tts | POST | 文本转语音 | 无 |

##### 获取NLS访问令牌

| 参数名 | 说明 | 类型 | 必填 | 默认值 |
|-------|-----|------|-----|-------|
| 无参数 | - | - | - | - |

**响应示例**：

```json
{
  "code": 0,
  "data": {
    "token": "xxxxxxxx",
    "expireTime": 1234567890
  }
}
```

##### 文本转语音

| 参数名 | 说明 | 类型 | 必填 | 默认值 |
|-------|-----|------|-----|-------|
| text | 要转换的文本内容 | string | 是 | - |
| format | 音频格式 | string | 否 | mp3 |
| voice | 发音人 | string | 否 | xiaoyun |
| volume | 音量 | number | 否 | 50 |
| speech_rate | 语速 | number | 否 | 0 |
| pitch_rate | 语调 | number | 否 | 0 |

**响应示例**：

```json
{
  "code": 0,
  "data": {
    "audio_file": "/path/to/audio/file.mp3"
  }
}
```

### 服务API

fastify-aliyun插件在Fastify实例上注册了`aliyun`命名空间，提供以下服务API：

#### NLS服务 (fastify.aliyun.nls)

| 方法名 | 说明 | 参数 | 返回值 |
|-------|------|------|-------|
| getToken | 获取NLS访问令牌 | 无 | Promise<{token, expireTime}> |
| tts | 文本转语音 | options: {text, format, voice, volume, speech_rate, pitch_rate} | Promise<{audio_file}> |

#### OSS服务 (fastify.aliyun.oss)

| 方法名 | 说明 | 参数 | 返回值 |
|-------|------|------|-------|
| createClient | 创建OSS客户端 | options: {region, accessKeyId, accessKeySecret, bucket} | OSS客户端实例 |
| uploadFile | 上传文件 | filePath, objectName, options | Promise<{url, name}> |
| uploadFileStream | 上传文件流 | fileStream, objectName, options | Promise<{url, name}> |
| downloadFile | 下载文件 | objectName, localPath | Promise<void> |
| getFileStream | 获取文件流 | objectName | Promise<Readable> |
| getFileLink | 获取文件链接 | objectName, options | string |
| deleteFile | 删除文件，对象不存在视为成功 | { filename } | Promise<void> |
| deleteFiles | 批量删除文件 | { filenames } | Promise<{ deleted: string[], failed: { filename: string, message: string }[] }> |

### 使用示例

#### 获取NLS令牌

```javascript
fastify.get('/api/token', async (request, reply) => {
  const tokenData = await fastify.aliyun.nls.getToken();
  return { token: tokenData.token };
});
```

#### 文本转语音

```javascript
fastify.post('/api/speak', async (request, reply) => {
  const { text } = request.body;
  const result = await fastify.aliyun.nls.tts({
    text,
    format: 'mp3',
    voice: 'xiaoyun'
  });
  return { audioFile: result.audio_file };
});
```

#### 上传文件到OSS

```javascript
fastify.post('/api/upload', async (request, reply) => {
  const data = await request.file();
  const result = await fastify.aliyun.oss.uploadFileStream(
    data.file,
    `uploads/${data.filename}`,
    { contentType: data.mimetype }
  );
  return { url: result.url };
});
```

#### 获取OSS文件链接

```javascript
fastify.get('/api/files/:filename', async (request, reply) => {
  const { filename } = request.params;
  const url = fastify.aliyun.oss.getFileLink(`uploads/${filename}`);
  return { url };
});
```
