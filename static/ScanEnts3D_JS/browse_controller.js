import * as THREE from '/build/three.module.js';
import { GLTFLoader } from '/js/GLTFLoader.js';
import { OrbitControls } from '/js/OrbitControls.js';
import { DRACOLoader } from '/js/DRACOLoader.js';

class Viewer {
    constructor(parent) {
        this.parent = parent
        this.mouse = { x: 0, y: 0 };

        this.target_class = data['target_class'];
        this.objects_org_material = {};

        var bb = document.querySelector('#scene-viewer-id')
            .getBoundingClientRect(),
            width = bb.right - bb.left;

        this.state = {
            width: width * 2,
            height: width,
            object_selection_enabled: false,
            last_hovered_object_name: null,
            last_hovered_object: null,
            selected_objects_dict: {},
        }

        // Create Raycaster
        this.bboxes = data['bboxes']
        this.raycaster = new THREE.Raycaster();
        this.raycaster.params = {
            Mesh: {},
            Line: { threshold: 0.01 },
            LOD: {},
            Points: { threshold: 0.01 },
            Sprite: {}
        }

        // Create Scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0xdddddd);

        // Create Camera
        this.camera = new THREE.PerspectiveCamera(75, this.state.width / this.state.height, 0.1, 1000);
        this.camera.rotation.y = 45 / 180 * Math.PI;
        this.camera.position.x = 2;
        this.camera.position.y = 0;
        this.camera.position.z = 0;


        // Create Renderer
        this.renderer = new THREE.WebGLRenderer({ antialias: true });

        var render_size_factor = 2;
        this.renderer.setSize(this.state.width / 2, this.state.height / render_size_factor);
        this.renderer.physicallyCorrectLights = true;
        this.renderer.outputEncoding = THREE.sRGBEncoding;

        document.getElementById("scene-viewer-id").appendChild(this.renderer.domElement);

        // Create OrbitControls
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.addEventListener('change', function (event) {
            _this.render();
        });
        this.controls.autoRotate = true;
        this.controls.keys = {
            LEFT: 'ArrowLeft', //left arrow
            UP: 'ArrowUp', // up arrow
            RIGHT: 'ArrowRight', // right arrow
            BOTTOM: 'ArrowDown' // down arrow
        }

        this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
        this.pmremGenerator.compileEquirectangularShader();

        // Create GLTF loader
        this.loader = new GLTFLoader().setDRACOLoader(
            new DRACOLoader().setDecoderPath('wasm/')
        );

        // Load the GLTF Scene
        var _this = this;

        // Add mouse evenets for double clicking and dragging
        _this.rightmousemove = false;
        this.renderer.domElement.addEventListener("mousedown", function (event) {
            _this.rightmousemove = false;
            if (event.button == 2) { // Right click
                _this.rightmousemove = true;
                return false;
            }
        });
        // this.renderer.domElement.addEventListener("mousemove", function (event) {
        //     if (_this.rightmousemove === true) {
        //         // Use stopImmediatePropagation to stop the other handeller from trigerring
        //         event.stopImmediatePropagation();
        //     } else {
        //         _this.hover(event);
        //     }
        // });

        this.renderer.domElement.addEventListener('dblclick', function (event) {
            _this.raycast(event);
        }, false);

    }

    load() {
        var _this = this;

        this.loader.load('/scans_compressed/' + data['scene_id'] + '.glb', function (gltf) {
            const _scene = gltf.scene || gltf.scenes[0]

            const clips = gltf.animations || [];
            _this.setContent(_scene, clips);
            _this.render();
            _this.parent.start();
        });
    }

    render() {
        this.renderer.render(this.scene, this.camera);
    }

    raycast(e) {
        if (this.state.object_selection_enabled === false)
            return;

        // Step 1: Detect light helper
        //1. sets the mouse position with a coordinate system where the center
        //   of the screen is the origin
        this.mouse.x = (e.offsetX / this.state.width * 2) * 2 - 1;
        this.mouse.y = - (e.offsetY / this.state.height * 2) * 2 + 1;

        //2. set the picking ray from the camera position and mouse coordinates
        this.camera.updateProjectionMatrix();
        this.raycaster.setFromCamera(this.mouse, this.camera);

        //3. compute intersections (note the 2nd parameter)
        var intersects = this.raycaster.intersectObjects(this.scene.children, true);

        for (var i = 0; i < intersects.length; i++) {
            if (intersects[i].object.name.includes("BOXHELPER"))
                continue;

            this.applyObjectDoubleClick(intersects[i].object)
            this.render();

            i = intersects.length;
        }

    }


    hover(e) {
        // console.log("CLICK")
        // Step 1: Detect light helper
        //1. sets the mouse position with a coordinate system where the center
        //   of the screen is the origin
        this.mouse.x = (e.offsetX / this.state.width * 2) * 2 - 1;
        this.mouse.y = - (e.offsetY / this.state.height * 2) * 2 + 1;

        // console.log("CLICK2")

        //2. set the picking ray from the camera position and mouse coordinates
        this.camera.updateProjectionMatrix();
        this.raycaster.setFromCamera(this.mouse, this.camera);

        // console.log("CLICK3")


        if (this.state.last_hovered_object_name === null || this.state.last_hovered_object === null) {
            this.state.last_hovered_object = null;
            this.state.last_hovered_object_name = null;
        } else {
            this.state.last_hovered_object.material = this.objects_org_material[this.state.last_hovered_object_name]
            this.state.last_hovered_object_name = null;
        }

        //3. compute intersections (note the 2nd parameter)
        var intersects = this.raycaster.intersectObjects(this.scene.children, true);
        // console.log(last_hovered_object_name)
        // console.log(last_hovered_object)

        if (intersects.length === 0) { }

        for (var i = 0; i < intersects.length; i++) {
            if (intersects[i].object.name.includes("BOXHELPER"))
                continue;

            if (intersects[i].object.name in this.state.selected_objects_dict) {
                this.state.last_hovered_object_name = null;
                this.state.last_hovered_object = null;
                break;
            }

            this.state.last_hovered_object = intersects[i].object
            this.state.last_hovered_object_name = this.state.last_hovered_object.name


            // console.log(last_hovered_object_name)
            this.state.last_hovered_object.material = new THREE.MeshPhongMaterial({ color: 0xe2cf2e, specular: 0x111111, shininess: 30, fog: true })

            break;
        }

        this.render()

    }

    show_annotation() {
        // Drawing the target bounding box
        // Save also the material of every object
        var target_object_name = data['target_object_id'] + '_' + data['target_class'];
        object.traverse(function (child) {
            if (child.name === target_object_name) {
                const box = new THREE.BoxHelper(child, 0x00ff000);
                box.name = "BOXHELPER"
                object.add(box);
            }
        });

        var target_object = null;
        this.scene.traverse(function (child) {
            if (child.name === target_object_name) {
                target_object = child;
            }
        });

        this.camera.position.copy(this.camera.position)
        this.camera.lookAt(target_object.position)
        this.camera.near = size / 1000;
        this.camera.far = size * 1000;
        this.camera.scale.set(size, size, size);
        this.camera.updateProjectionMatrix();
    }

    setContent(object, clips) {
        var _this = this;

        object.traverse(child => {
            if (child.material) child.material.metalness = 0;
        });


        object.traverse(function (child) {
            child.updateMatrix();
            _this.objects_org_material[child.name] = child.material;
        });

        var box = new THREE.Box3().setFromObject(object);
        var size = box.getSize(new THREE.Vector3()).length();
        const center = box.getCenter(new THREE.Vector3());

        object.position.x -= center.x;// += (object.position.x - center.x);
        object.position.y -= center.y; //+= (object.position.y - center.y);
        object.position.z -= center.z;//+= (object.position.z - center.z)

        this.scene.add(object);

        this.controls.target.copy(this.scene.position)

        object.traverse((node) => {
            if (node.isLight) {

            } else if (node.isMesh) {
                // TODO(https://github.com/mrdoob/three.js/pull/18235): Clean up.
                node.material.depthWrite = !node.material.transparent;
            }
        });
    }


    addLights() {
        var state = {

            background: false,
            playbackSpeed: 1.0,
            actionStates: {},
            wireframe: false,
            skeleton: false,
            grid: false,

            // Lights
            addLights: true,
            exposure: 1.0,
            textureEncoding: 'sRGB',
            ambientIntensity: 2.5,
            ambientColor: 0xFFFFFF,
            directIntensity: 0.8 * Math.PI, // TODO(#116)
            directColor: 0xFFFFFF,
            bgColor1: '#ffffff',
            bgColor2: '#353535'
        };

        const light1 = new THREE.AmbientLight(state.ambientColor, state.ambientIntensity);
        light1.name = 'ambient_light';


        const light2 = new THREE.DirectionalLight(state.directColor, state.directIntensity);
        light2.position.set(0.5, 0, 0.866); // ~60º
        light1.intensity = state.ambientIntensity;
        light1.color.setHex(state.ambientColor);
        light2.intensity = state.directIntensity;
        light2.color.setHex(state.directColor);
        light2.name = 'main_light';
        this.scene.add(light1);
        this.scene.add(light2);

        this.renderer.toneMappingExposure = state.exposure;

        // this.lights.push(light1, light2);
    }

    applyObjectDoubleClick(object) {
        console.log(object)

        if (this.state.last_hovered_object_name !== null) {
            this.state.last_hovered_object.material = this.objects_org_material[this.state.last_hovered_object_name]
            this.state.last_hovered_object_name = null;
            this.state.last_hovered_object = null;
        }

        if (object.name in this.state.selected_objects_dict)
            this.unselectObject(object);
        else
            this.selectObject(object)
    }

    selectObject(object) {
        this.state.selected_objects_dict[object.name] = new THREE.BoxHelper(object, 0xd62828);
        this.state.selected_objects_dict[object.name].name = object.name + '_BOXHELPER';
        // this.scene.add(this.state.selected_objects_dict[object.name]);

        object.material = new THREE.MeshPhongMaterial({ color: 0xd62828, specular: 0x111111, shininess: 30, fog: true })

        var span_element = document.createElement("span")
        span_element.classList.add("badge")
        span_element.classList.add("bg-info")
        span_element.classList.add("text-dark")
        span_element.innerHTML = object.name;
        span_element.id = 'span-el-' + object.name;
        // document.getElementById("multi-object-select-list-id").appendChild(span_element)

        console.log("Current selected objects", Object.keys(this.state.selected_objects_dict))
    }

    unselectObject(object) {
        // remove the bounding box 
        // if (object.name in this.state.selected_objects_dict)
        // this.scene.remove(this.state.selected_objects_dict[object.name])

        // remove the dictionary entry
        delete this.state.selected_objects_dict[object.name];

        object.material = this.objects_org_material[object.name]

        $('#' + 'span-el-' + object.name).remove();

        console.log("Current selected objects", Object.keys(this.state.selected_objects_dict))
    }

    unselectAllObjects() {
        console.log("Deleting all objects", Object.keys(this.state.selected_objects_dict))

        for (const [key, value] of Object.entries(this.state.selected_objects_dict)) {
            //Do stuff where key would be 0 and value would be the object
            this.scene.remove(value);
            $('#' + 'span-el-' + key).remove();

            var _this = this;
            this.scene.traverse(function (child) {
                if (child.name === key) {
                    child.material = _this.objects_org_material[child.name];
                }
            });
        }

        this.state.selected_objects_dict = {};

        this.render();
    }

    selectObjects(object_names) {
        console.log('Objects to be selected', object_names)
        var _this = this;
        this.scene.traverse(function (child) {
            if (object_names.includes(child.name)) {
                _this.selectObject(child);
            }
        });
        this.render();
    }

    getCurrentSelectedObjects() {
        return Object.keys(this.state.selected_objects_dict);
    }

}

class DataController {
    constructor(data) {
        var _this = this;
        this.annotations = []
        this.annotation_id = 0

        this.preview_only = 0;

        this.scene_annotations = data.annotations;
        this.scene_id = data.scene_id;

        this.viewer = new Viewer(this);
        this.viewer.load();
        this.suppress_object_checks = false;
        this.allow_edits = false;
        this.dataset = ['nr3d', 'scanrefer'];
        this.selected_object_id = null;
        $('#objects-found-id').attr('hidden', true);
    }

    showAnnotation(annotation) {
        this.utterance = annotation['utterance'];
        this.utterance_words = annotation['utterance_words'];
        this.example_id = annotation['example-id'];

        this.words_menu = new WordsMenu(annotation['utterance_words'], "words-select-id", this.preview_only);

        this.words_menu.view_mode = true;
        this.words_menu.disabled = false;
        for (var i = 0; i < annotation['annotation'].length; i++) {
            var entity = annotation['annotation'][i]

            // Now add the objects/words selected
            this.annotation_id = parseInt(entity['id']);
            this.words_menu.current_fill_value = entity['words_menu_fill_value']
            for (var j = 0; j < entity['words'].length; j++)
                this.words_menu.words_state[entity['words'][j]] = entity['words_menu_fill_value']
            this.words_menu.reflect_state(false);

            // Now finalize the annotations
            this.words_menu.finalizeAddingNewObject()
            // Add it
            this.addAnnotationEntry(entity);
            // this.annotation_id = parseInt(entity['id']) + 1;
            // this.reset_warning();
            // this.words_menu.reflect_state();
        }

        this.words_menu.setFirstFillUpAvailableValue(true);
        this.words_menu.disabled = true;
        this.words_menu.render();
        $('#objects-found-id').attr('hidden', false);
    }

    createElementFromHTML(htmlString) {
        var div = document.createElement('div');
        div.innerHTML = htmlString.trim();

        // Change this to div.childNodes to support multiple top-level nodes.
        return div.firstChild;
    }

    updateDatasetSelection () {
        var _this = this;

        _this.dataset = ['nr3d', 'scanrefer'];
        if (document.getElementById("nr3dRadioId").checked === true) {
            _this.dataset = ['nr3d'];
        } else if (document.getElementById("scanreferRadioId").checked === true) {
            _this.dataset = ['scanrefer'];
        }
        
        if (this.selected_object_id !== null) {
            _this.populateAnnotationsList(this.selected_object_id);
        }
        
    }

    addDatasetSelectorRadioButtons() {
        var _this = this;

        document.getElementById("nr3dRadioId").onclick = function (button) {
            _this.updateDatasetSelection();
        };

        document.getElementById("scanreferRadioId").onclick = function (button) {
            _this.updateDatasetSelection();
        };

        document.getElementById("bothRadioId").onclick = function (button) {
            _this.updateDatasetSelection();
        };
    }

    populateObjectsList() {
        var objects = this.scene_annotations;
        var _this = this;
        document.getElementById("objectsList").innerHTML = "";

        for (const [key, value] of Object.entries(objects)) {

            // Now we need to find the object name
            var object_name = 'tmp';
            if (_this.viewer.scene.children.length > 0) {
                for (var i  = 0; i < _this.viewer.scene.children[0].children.length; i++) {
                    var node = _this.viewer.scene.children[0].children[i];
                    var node_object_id = parseInt(node.name.split('_')[0]);
                    if (node_object_id === parseInt(key)) {
                        object_name = node.name;
                    }
                }
            }

            var option = `<a onclick="badUtteranceBtnAction()" id="${key}" class="btn list-group-item"> <span>${object_name}</span> <i class="fa-solid fa-circle-arrow-right"></i></a>`
            var element = this.createElementFromHTML(option);

            element.onclick = function (button) {
                _this.selected_object_id = this.id;
                _this.populateAnnotationsList(this.id);
            };

            document.getElementById("objectsList").appendChild(element);
        }

        $('#objectsList').btsListFilter('#searchinput', {
            itemChild: 'span',
            minLength: 1,
            initial: false,
            casesensitive: false,
            eventKey: 'keyup',
            resetOnBlur: true,
        });
    }

    populateAnnotationsList(ind) {
        var objectExamples = this.scene_annotations[ind];
        var _this = this;
        document.getElementById("examplesList").innerHTML = "";

        for (const [key, value] of Object.entries(objectExamples)) {

            if (key === 'nr3d' && this.dataset.includes('nr3d')) {
                for (var i = 0; i < value.length; i++) {
                    var annotation = objectExamples[key][i];
                    // var option = `
                    // <a  id="${ind}_nr3d_${i}" class="btn list-group-item"><span>${annotation['utterance_words'].join(' ')}</span></a>`
                    
                    var option= `<li class="list-group-item" id="${ind}_nr3d_${i}">
                    <i class="fa-solid fa-circle-dot"></i> ${annotation['utterance_words'].join(' ')}
                        <span class="badge bg-success" 
                        style="color: white">
                        Nr3D
                        </span>
                    </li>`

                    var element = this.createElementFromHTML(option);
                    
                    element.onclick = function (button) {
                        _this.populateAnnotation(this.id);
                    };

                    document.getElementById("examplesList").appendChild(element);
                }
            } else if (key === 'scanrefer' && this.dataset.includes('scanrefer')) {
                for (var i = 0; i < value.length; i++) {
                    var annotation = objectExamples[key][i];
                    var option = `
                    <a   class="btn list-group-item"><span></span></a>`
                    
                    var option= `<li class="list-group-item" id="${ind}_scanrefer_${i}">
                    <i class="fa-solid fa-circle-dot"></i> ${annotation['utterance_words'].join(' ')}
                        <span class="badge bg-danger" 
                        style="color: white">
                        ScanRefer
                        </span>
                    </li>`
                    var element = this.createElementFromHTML(option);
                    
                    element.onclick = function (button) {
                        _this.populateAnnotation(this.id);
                    };

                    document.getElementById("examplesList").appendChild(element);
                }
            }
            else {
                continue;
            }
        }
    }

    populateAnnotation(identifier) {
        document.getElementById("object-entities-list-id").innerHTML = "";
        this.annotations = []
        this.annotation_id = 0
        this.viewer.unselectAllObjects();

        var vals = identifier.split('_');
        var object_id = vals[0];
        var dataset = vals[1];
        var ind = vals[2];

        var annotation = this.scene_annotations[object_id][dataset][ind];

        this.showAnnotation(annotation);
        
    }

    serialize() {
        var d = {};
        d['hit_id'] = data['hitId'] || "undefined";
        d['assignmentId'] = data['assignmentId'] || "undefined";
        d['workerId'] = data['workerId'] || "undefined";
        d['turkSubmitTo'] = data['turkSubmitTo'] || "undefined";
        d['utterance_id'] = data['utterance_id'] || "undefined";
        d['example-id'] = data['example-id'] || "undefined";

        var non_deleted_annotations = [];
        for (var i = 0; i < this.annotations.length; i++) {
            if (this.annotations[i].deleted === true)
                continue;
            non_deleted_annotations.push(this.annotations[i]);
        }

        d['annotation'] = non_deleted_annotations;

        // d['annotation'] = this.annotations;
        d['bad-annotation'] = document.getElementById("form-bad-utterance").checked;
        d['utterance_words'] = this.utterance_words;
        return d;
    }

    addAnnotationEntry(annotation_entry) {
        this.annotations.push(annotation_entry);
        // console.log("Current annotations", this.annotations)

        // Add the annotation entry to the html list
        var entry_div = document.createElement("div");
        entry_div.id = "annotation-entry-" + annotation_entry.id;

        var view_entry_button = document.createElement("button");
        view_entry_button.type = 'button'
        view_entry_button.id = "annotation-entry-view-button_" + annotation_entry.id
        view_entry_button.classList.add("btn");
        view_entry_button.classList.add("btn-success");
        view_entry_button.classList.add("btn-sm");
        view_entry_button.innerHTML = 'Show';
        view_entry_button.style = "margin-right: 5px; margin-top: 5px"

        var _this = this;
        view_entry_button.onclick = function (button) {
            _this.ViewAnnotationEntry(this.id);
        };
        entry_div.appendChild(view_entry_button);

        var edit_entry_button = document.createElement("button");
        edit_entry_button.type = 'button'
        edit_entry_button.id = "annotation-entry-change-button_" + this.annotation_id
        edit_entry_button.classList.add("btn");
        edit_entry_button.classList.add("btn-success");
        edit_entry_button.classList.add("btn-sm");
        edit_entry_button.innerHTML = 'Edit';
        edit_entry_button.disabled = !this.allow_edits;
        edit_entry_button.style = "margin-right: 5px; margin-top: 5px"

        var _this = this;
        edit_entry_button.onclick = function (button) {
            _this.EditAnnotationEntry(this.id);
        };

        // entry_div.appendChild(edit_entry_button);


        var delete_entry_button = document.createElement("button");
        delete_entry_button.type = 'button'
        delete_entry_button.id = "annotation-entry-delete-button_" + this.annotation_id
        delete_entry_button.classList.add("btn");
        delete_entry_button.classList.add("btn-danger");
        delete_entry_button.classList.add("btn-sm");
        delete_entry_button.innerHTML = 'Delete';
        delete_entry_button.disabled = !this.allow_edits;
        delete_entry_button.style = "margin-right: 5px; margin-top: 5px"

        var _this = this;
        delete_entry_button.onclick = function (button) {
            _this.deleteAnnotationEntry(this.id);
        };

        // entry_div.appendChild(delete_entry_button);

        // Selected words
        var selected_words = "";
        for (var i = 0; i < annotation_entry['words'].length; i++) {
            selected_words += this.utterance_words[annotation_entry['words'][i]];
            selected_words += " ";
        }

        // var selected_objects = "";
        // for (var i = 0; i < annotation_entry['objects'].length; i++) {
        //     selected_objects += annotation_entry['objects'][i];
        //     selected_objects += " ";
        // }

        var text = document.createElement("span")
        if (annotation_entry['objects'].length > 0)
            text.innerHTML = "  <b> " + selected_words + "</b>, <b>" + annotation_entry['objects'].length + " </b> object(s) found ";
        else
            text.innerHTML = "  <b> " + selected_words + "</b>, No object(s) found ";

        entry_div.appendChild(text)

        document.getElementById("object-entities-list-id").appendChild(entry_div);
    }

    deleteAnnotationEntry(annotation_button_id) {
        var _id = parseInt(annotation_button_id.split('_')[1]);
        var entry_id = "annotation-entry-" + _id;
        $(`#${entry_id}`).remove();

        // Mark the annotation removed
        var annotation_index = -1;
        for (var i = 0; i < this.annotations.length; i++) {
            if (this.annotations[i]['id'] === _id) {
                annotation_index = i;
                this.annotations[i]['deleted'] = true;
                break;
            }
        }
        console.log("Annotation Index", annotation_index)
        // Remove the annotation in the words select
        console.log("Deleting entry with annotation", this.annotations[annotation_index]['words_menu_fill_value'])
        console.log("Before deletion annotation fill up value", this.words_menu.current_fill_value)
        this.words_menu.deleteEntity(this.annotations[annotation_index]['words_menu_fill_value'])

        console.log("After deletion Current annotation fill up value", this.words_menu.current_fill_value)

        this.updateUserAnnotation();
        console.log("After deletion update Current annotation fill up value", this.words_menu.current_fill_value)
        this.viewer.unselectAllObjects()

    }

    ViewAnnotationEntry(annotation_button_id) {
        // this.viewer.state.object_selection_enabled = true;
        this.words_menu.view_mode = true;
        this.viewer.unselectAllObjects();

        var _id = parseInt(annotation_button_id.split('_')[1]);
        var annotation_index = -1;
        for (var i = 0; i < this.annotations.length; i++) {
            if (this.annotations[i]['id'] === _id) {
                annotation_index = i;
                break;
            }
        }

        this.words_menu.current_fill_value = this.annotations[annotation_index].words_menu_fill_value
        this.words_menu.render();
        this.viewer.selectObjects(this.annotations[annotation_index].objects)

    }

    EditAnnotationEntry(annotation_button_id) {
        this.words_menu.view_mode = false;

        if (this.words_menu.disabled === false) {
            // Cancel mode
            document.getElementById("cancel-add-object-btn-id").click();
        }

        $("#object-entities-list-id :button").attr("disabled", true);

        var _id = parseInt(annotation_button_id.split('_')[1]);
        var annotation_index = -1;
        var c_f_value = -1;
        for (var i = 0; i < this.annotations.length; i++) {
            if (this.annotations[i]['id'] === _id) {
                annotation_index = i;
                c_f_value = this.annotations[i]['current_fill_value']
                break;
            }
        }
        // document.getElementById("#" + annotation_button_id).disabled = true; // TODO add this Ahmed
        this.finish_object_button.hidden = false;
        this.finish_object_button.disabled = false;
        this.cancel_edit_object_button.hidden = false;
        this.cancel_edit_object_button.disabled = false;
        this.cant_find_objects_button.hidden = false;
        this.cant_find_objects_button.disabled = false;

        document.getElementById("multi-object-select-message-id").hidden = false;
        document.getElementById("multi-object-select-message-id").innerHTML = 'Did you select all words and objects for ' + "" + '?<br>If no, you can <b>still</b> add &amp; remove more <b>words</b> and <b>objects</b>.';
        // document.getElementById("multi-object-select-list-id").hidden = false;
        document.getElementById("confirm-section-id").hidden = false;


        // Enable the viewer selection
        this.viewer.state.object_selection_enabled = true;
        this.viewer.unselectAllObjects();
        this.viewer.selectObjects(this.annotations[annotation_index]['objects']);
    }

    updateUserAnnotation() {
        $("#form-user-input-id").val(JSON.stringify(this.serialize()));
    }

    start() {
        // hide the spinner
        $("#spinner-id").remove();

        // 
        this.addDatasetSelectorRadioButtons();
        this.populateObjectsList();

        // Add lights
        this.viewer.scene.add(this.viewer.camera);
        this.viewer.addLights()
        this.viewer.render();
    }

    reset_warning() {
        document.getElementById("alert-message-id").innerHTML = "";
        document.getElementById("alert-message-id").hidden = true;
    }

    add_warning() {
        document.getElementById("alert-message-id").innerHTML = "Please double click on the 3D objects that correspond to the selected words!"
        document.getElementById("alert-message-id").hidden = false;
    }
}

class WordsMenu {
    constructor(words, parent_dom_id, preview_only) {
        this.words = words;
        this.parent_dom_id = parent_dom_id;
        this.words_state = new Array(this.words.length);
        this.current_fill_value = 0;
        this.first_time_selection = true;
        this.disabled = true;
        this.finished_selection = true;
        this.entities = {};
        this.preview_only = preview_only;
        this.edit_mode = false;
        this.edit_fill_value = null;
        this.pre_edit_state = null;
        this.view_mode = false;

        for (var i = 0; i < this.words.length; ++i) {
            this.words_state[i] = -1; // -1 means not used
        }


        this.disable();
    }

    _addWord(index) {
        var _this = this;

        // Get the parent element
        var ul = document.getElementById(this.parent_dom_id);

        // Create the word element
        var li = document.createElement("button");

        // Set the word text value
        li.innerHTML = this.words[index];

        // Set the word id
        li.setAttribute("id", index.toString()); // added line
        li.classList.add("btn")
        li.classList.add("btn-light");

        if ((this.words_state[index] > -1 && this.words_state[index] !== this.current_fill_value) || this.preview_only === 1)
            li.disabled = true;
        if (this.words_state[index] === this.current_fill_value) {
            li.classList.add(`btn-cur-sel`)
            li.style = " border: 2px solid black; margin: 12; padding: 5; margin-right:5px margin-top:5px; margin-left:5px; margin-bottom:5px"
        }
        else {
            if (this.words_state[index] > -1) {
                // Selected before
                li.classList.add(`btn--1`)
                li.style = " border: 2px solid grey; margin: 12; padding: 5; margin-right:5px margin-top:5px; margin-left:5px; margin-bottom:5px"
            } else {
                // Not selected and not chosen before
                li.classList.add(`btn-0`)
                li.style = " border: 2px solid grey; margin: 12; padding: 5; margin-right:5px margin-top:5px; margin-left:5px; margin-bottom:5px"
            }
        }

        // Create the bind 
        li.onclick = function (value, item) {
            _this.setValue(this.id);
        };

        // Append to the word in the list
        ul.appendChild(li);
    }

    reflect_state(update_fill_value = true) {
        if (this.disabled === true)
            return;

        if (update_fill_value === true)
            this.setFirstFillUpAvailableValue();


        console.log("Pre reflect state", this.entities)

        this.entities = {};

        for (var i = 0; i < this.words.length; ++i) {
            if (this.words_state[i] === -1)
                continue;
            if (this.words_state[i] in this.entities) {
                this.entities[this.words_state[i]].push(i);
            } else {
                this.entities[this.words_state[i]] = [i];
            }
        }

    }

    render() {
        // remove all the html inside the parent dom
        var ul = document.getElementById(this.parent_dom_id);
        ul.innerHTML = "";

        for (var i = 0; i < this.words.length; ++i) {
            // Add the word to the html
            this._addWord(i);
        }
    }

    setFirstFillUpAvailableValue(suppress = false) {

        console.log("Entities", this.entities)
        if (suppress === false) {
            if (this.disabled === true)
                return;

            if (this.first_time_selection === false)
                return;
            this.first_time_selection = false;
        }

        for (var i = 0; i < 64; i++) {
            if (i in this.entities)
                continue;

            this.current_fill_value = i;
            console.log("Current fill up value", i);
            return;
        }
    }

    setValue(word_index) {
        if (this.view_mode === true) {
            return;
        }

        if (this.disabled === true) { // This means that this is new possible annotation
            document.getElementById("add-new-object-btn-id").click();
        }

        if (this.words_state[word_index] === this.current_fill_value) {
            console.log("Click event: Setting word with index", word_index, " with value", -1);
            this.words_state[word_index] = -1;
        }
        else if (this.words_state[word_index] === -1) {
            console.log("Click event: Setting word with index", word_index, " with value", this.current_fill_value);
            this.words_state[word_index] = this.current_fill_value;
        }

        // Call Update and render
        this.reflect_state();
        this.render();

        var selected_words_str = this.getCurrentSelectedWords(true);
        document.getElementById("multi-object-select-message-id").innerHTML = 'Did you select all words and objects for "<b>' + selected_words_str + '</b>"?<br>If no, you can <b>still</b> add &amp; remove more <b>words</b> and <b>objects</b>.';

        if (selected_words.length === 0) {
            document.getElementById("cancel-add-object-btn-id").click();
        }
    }

    deleteEntity(entity_index) {
        entity_index = parseInt(entity_index)

        if (this.disabled === false) {
            document.getElementById("cancel-add-object-btn-id").click();
        }

        // Reset the state array
        for (var i = 0; i < this.entities[entity_index].length; i++) {
            this.words_state[this.entities[entity_index][i]] = -1;
        }

        delete this.entities[entity_index];

        // Call Update and render

        console.log("Calling reflect state in deleteEntry")
        this.reflect_state();
        this.render();

    }

    cancelEntity() {
        var entity_index = this.current_fill_value;
        console.log("Before", this.words_state)
        // Reset the state array
        if (entity_index in this.entities) {
            for (var i = 0; i < this.entities[entity_index].length; i++) {
                this.words_state[this.entities[entity_index][i]] = -1;
            }

            delete this.entities[entity_index];
        }
        console.log("After", this.words_state)
        console.log(this.entities)

    }

    prepareAddingNewObject() {
        if (this.finished_selection === false) {
            return;
        }
        this.first_time_selection = true;
        this.disabled = false;
        this.finished_selection = false;
        this.reflect_state();
        this.render();
    }

    finalizeAddingNewObject(update_fill_value = true) {
        if (this.edit_mode === true) {
            var entry_id = "annotation-entry-" + this.current_fill_value;
            $(`#${entry_id}`).remove();

            this.edit_mode = false;
            this.edit_fill_value = null;
            this.pre_edit_state = null;
            $("#object-entities-list-id :button").attr("disabled", false);
        }
        if (this.finished_selection === true)
            return;
        this.first_time_selection = false;
        this.disabled = true;
        this.finished_selection = true;
        this.setFirstFillUpAvailableValue(true)
        this.reflect_state(update_fill_value);
        this.render();
    }

    getCurrentSelectedWords(as_string = false) {
        var selected_words = [];
        for (var i = 0; i < this.words.length; ++i) {
            if (this.words_state[i] === this.current_fill_value) {
                selected_words.push(i);
            }
        }

        if (as_string === true) {
            var selected_words_str = "";
            for (var i = 0; i < selected_words.length; i++) {
                selected_words_str += this.words[selected_words[i]];
                if (i < selected_words.length - 1)
                    selected_words_str += " ";
            }
            return selected_words_str;
        }

        return selected_words;
    }

    disable() {
        this.preview_only = 1;
        this.render();
    }

    enable() {
        this.preview_only = 0;
        this.render();
    }

}


document.addEventListener('DOMContentLoaded', () => {
    console.log("DATA", data)
    var form = document.getElementById('annotation_form');

    // Create the data object and create the a
    var annotation_data_controller = new DataController(data);

    document.getElementById("sceneIDNav").innerHTML = data.scene_id;
});
