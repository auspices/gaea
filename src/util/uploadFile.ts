// XMLHttpRequest provides progress for direct PUTs to Atlas's signed URLs.
export function uploadFile(
  file: File,
  url: string,
  progress: (percent: number) => void
) {
  return new Promise<string>((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('PUT', url)
    request.setRequestHeader('Content-Type', file.type)
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total)
        progress(Math.floor((99 * event.loaded) / event.total))
    }
    request.onerror = () => reject(new Error('File upload failed'))
    request.onabort = () => reject(new Error('File upload cancelled'))
    request.onload = () => {
      if (request.status >= 200 && request.status < 300)
        resolve(url.split('?')[0])
      else reject(new Error('File upload failed (' + request.status + ')'))
    }
    request.send(file)
  })
}
