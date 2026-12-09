file(GLOB CPU_BACKENDS "${SOURCE_DIR}/libggml-cpu*.so")

if(NOT CPU_BACKENDS)
    message(FATAL_ERROR "No ggml CPU backend libraries found in ${SOURCE_DIR}")
endif()

file(MAKE_DIRECTORY "${DEST_DIR}")

foreach(BACKEND ${CPU_BACKENDS})
    get_filename_component(NAME "${BACKEND}" NAME)
    file(COPY_FILE "${BACKEND}" "${DEST_DIR}/${NAME}" ONLY_IF_DIFFERENT)
    message(STATUS "Packaged CPU backend: ${NAME}")
endforeach()
