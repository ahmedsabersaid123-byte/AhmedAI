cmake_minimum_required(VERSION 3.22.1)
project("ahmedai_llama" LANGUAGES C CXX)

set(CMAKE_C_STANDARD 11)
set(CMAKE_C_STANDARD_REQUIRED ON)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# llama.cpp location: -DLLAMA_CPP_DIR=... (passed by app/build.gradle), default <repo>/llama.cpp
if(NOT DEFINED LLAMA_CPP_DIR)
    set(LLAMA_CPP_DIR "${CMAKE_CURRENT_LIST_DIR}/../../../../../../llama.cpp")
endif()
get_filename_component(LLAMA_CPP_DIR "${LLAMA_CPP_DIR}" ABSOLUTE)
if(NOT EXISTS "${LLAMA_CPP_DIR}/CMakeLists.txt")
    message(FATAL_ERROR "llama.cpp not found at ${LLAMA_CPP_DIR}")
endif()

if(ANDROID_ABI STREQUAL "arm64-v8a")
    set(GGML_SYSTEM_ARCH "ARM")
elseif(ANDROID_ABI STREQUAL "x86_64")
    set(GGML_SYSTEM_ARCH "x86")
else()
    message(FATAL_ERROR "Unsupported ABI: ${ANDROID_ABI}")
endif()

# Same switches as the upstream llama.android example, except:
#  - OpenMP OFF: libomp is not packaged automatically (docs/android.md also uses OFF)
#  - KleidiAI OFF: it is fetched from GitHub at configure time and mostly speeds Q4_0/Q8_0, not Q4_K_M
set(BUILD_SHARED_LIBS        ON  CACHE BOOL "" FORCE)
set(LLAMA_BUILD_COMMON       ON  CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TESTS        OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TOOLS        OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_EXAMPLES     OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_SERVER       OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_APP          OFF CACHE BOOL "" FORCE)
set(LLAMA_OPENSSL            OFF CACHE BOOL "" FORCE)
set(GGML_NATIVE              OFF CACHE BOOL "" FORCE)
set(GGML_BACKEND_DL          ON  CACHE BOOL "" FORCE)
set(GGML_CPU_ALL_VARIANTS    ON  CACHE BOOL "" FORCE)
set(GGML_LLAMAFILE           OFF CACHE BOOL "" FORCE)
set(GGML_OPENMP              OFF CACHE BOOL "" FORCE)
set(GGML_CPU_KLEIDIAI        OFF CACHE BOOL "" FORCE)

add_subdirectory("${LLAMA_CPP_DIR}" build-llama)

add_library(${CMAKE_PROJECT_NAME} SHARED ahmed_llama.cpp)
target_include_directories(${CMAKE_PROJECT_NAME} PRIVATE
        ${LLAMA_CPP_DIR}
        ${LLAMA_CPP_DIR}/common
        ${LLAMA_CPP_DIR}/include
        ${LLAMA_CPP_DIR}/ggml/include
        ${LLAMA_CPP_DIR}/ggml/src)
target_link_libraries(${CMAKE_PROJECT_NAME} llama llama-common android log)

# Copy dynamic ggml CPU backends into Android jniLibs for APK packaging.
add_custom_command(TARGET ahmedai_llama POST_BUILD
    COMMAND "${CMAKE_COMMAND}"
        "-DSOURCE_DIR=${CMAKE_BINARY_DIR}/bin"
        "-DDEST_DIR=${CMAKE_CURRENT_SOURCE_DIR}/../jniLibs/${ANDROID_ABI}"
        -P "${CMAKE_CURRENT_SOURCE_DIR}/copy_cpu_backends.cmake"
    COMMENT "Packaging ggml CPU backend libraries"
)
