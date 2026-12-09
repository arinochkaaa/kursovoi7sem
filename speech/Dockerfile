FROM alpine:3.23 AS build

RUN apk add --no-cache ca-certificates curl cmake g++ make linux-headers
WORKDIR /src
RUN curl --fail --location --retry 4 --retry-all-errors --http1.1 https://codeload.github.com/ggml-org/whisper.cpp/tar.gz/refs/tags/v1.9.5 \
    | tar -xz --strip-components=1
RUN cmake -S . -B build -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DGGML_NATIVE=OFF \
    -DWHISPER_BUILD_TESTS=OFF && cmake --build build --target whisper-server --parallel 4

FROM alpine:3.23

RUN apk add --no-cache ca-certificates curl ffmpeg libstdc++ libgomp
RUN --mount=type=bind,target=/build-context \
    mkdir -p /models \
    && if [ -f /build-context/.cache/ggml-base.en.bin ]; then \
        cp /build-context/.cache/ggml-base.en.bin /models/ggml-base.en.bin; \
    else \
        curl --fail --location --retry 4 --retry-all-errors --http1.1 \
          https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin \
          --output /models/ggml-base.en.bin; \
    fi \
    && echo 'a03779c86df3323075f5e796cb2ce5029f00ec8869eee3fdfb897afe36c6d002  /models/ggml-base.en.bin' | sha256sum -c -
COPY --from=build /src/build/bin/whisper-server /usr/local/bin/whisper-server

CMD ["whisper-server", "--host", "0.0.0.0", "-m", "/models/ggml-base.en.bin", "--convert", "--suppress-nst", "-t", "4"]
